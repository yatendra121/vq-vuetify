import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    watch,
    type ExtractPropTypes,
    type PropType,
    type Ref
} from "vue";
import { objectToQueryString } from "@qnx/composables";
import { tableListIdKey, useAutoId } from "./context";
import { useListFetch } from "./useListFetch";
import { useListStore, type MountedList } from "../stores/list";
import { readItemKey } from "../utils/itemValue";
import type { ListPage } from "../utils/listPage";
import type { HttpMethod } from "../types";

/** Internal — the props VqList and VqDataTable share. */
export const listProps = {
    /**
     * Needed only to link it: a `VqTableFilter` with the same `id` filters it, and
     * `useVqListControls(id)` reloads it or changes its rows. Generated when not set.
     */
    id: {
        type: String as PropType<string>,
        default: undefined
    },
    /**
     * URL the rows are fetched from. The query string carries the filter values, `page`,
     * `itemsPerPage` and, for a table, `sortBy`. The response is
     * `{ data: Row[], total: number }`, as `@qnx/response` sends a page, or
     * `{ data: { data: Row[], total: number } }`.
     */
    action: {
        type: String as PropType<string>,
        required: true
    },
    /** HTTP method of the request. */
    method: {
        type: String as PropType<HttpMethod>,
        default: "GET"
    },
    /**
     * Text sent as `search` in the query; a change refetches from the first page, after
     * `filter-debounce`. Handy for a search field above the rows without a `VqTableFilter`.
     */
    search: {
        type: String as PropType<string>,
        default: undefined
    },
    /**
     * Extra query values sent with every request, e.g. `{ status: "active" }`. A change
     * refetches from the first page. For values the user edits, use a `VqTableFilter`.
     */
    params: {
        type: Object as PropType<Record<string, unknown>>,
        default: undefined
    },
    /**
     * Delay in ms before a filter or `search` change refetches. Defaults to `0`, or to
     * `filterDebounce` in the component's `createVuetify({ defaults })`.
     */
    filterDebounce: {
        type: Number as PropType<number>,
        default: undefined
    },
    /**
     * Keeps the selection when the rows change for another reason than paging or sorting
     * (a filter, `search`, `params` or `action`). By default it is cleared then, as the
     * selected rows may no longer be in the data.
     */
    keepSelection: {
        type: Boolean,
        default: false
    }
} as const;

interface UseListOptions {
    /** The component's props, with the app's defaults applied. */
    props: Readonly<ExtractPropTypes<typeof listProps>>;
    /** The `item-value` the rows get: the key of a row's id. */
    itemValue: () => unknown;
    /** The prop holding the selection. */
    selection: () => unknown[] | null | undefined;
    /** The selection changed; emits the prop's `update:` event. */
    onSelect: (value: unknown[]) => void;
    /** Fetches the rows of the state as it is then. */
    load: () => Promise<void>;
    /** Before a load for other rows, such as those of another filter. */
    toFirstPage?: () => void;
    /** A request failed. */
    onError: (error: unknown) => void;
}

/**
 * Internal — what VqList and VqDataTable share: the rows, the request they come from, the
 * selection, and the link to a `VqTableFilter` and `useVqListControls` through the id.
 */
export const useList = <TItem>(options: UseListOptions) => {
    const { props } = options;
    const store = useListStore();
    const autoId = useAutoId("vq-list");
    const id = computed(() => props.id ?? autoId);
    provide(tableListIdKey, id);

    const items = ref([]) as Ref<TItem[]>;
    /** How many rows the server has. */
    const total = ref(0);
    const { loading, error, fetchPage } = useListFetch(options.onError);
    /** Fetches with the filter's values, `params`, `search` and the values given. */
    const fetchRows = (paging: Record<string, unknown>, apply: (page: ListPage<TItem>) => void) =>
        fetchPage(
            {
                action: props.action,
                method: props.method,
                params: {
                    ...store.filters[id.value],
                    ...props.params,
                    ...(props.search ? { search: props.search } : {}),
                    ...paging
                }
            },
            apply
        );

    const selected = ref(options.selection() ?? []);
    watch(options.selection, (value) => (selected.value = value ?? []));
    const select = (value: unknown[]) => {
        selected.value = value;
        options.onSelect(value);
    };

    // Loads once per tick, however many changes ask for it, and not before mount: a
    // `VqTableFilter` placed after the list has registered its values by then.
    let isMounted = false;
    let queued: Promise<void> | undefined;
    const whenMounted = new Promise<void>((resolve) => onMounted(resolve));
    const load = () =>
        (queued ??= whenMounted
            .then(() => nextTick())
            .then(() => {
                queued = undefined;
                // Once unmounted, nothing would abort the request.
                return isMounted ? options.load() : undefined;
            }));

    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopWaiting = () => {
        clearTimeout(timer);
        timer = undefined;
    };
    /** Loads other rows: from the first page, without the selection. */
    const startOver = () => {
        // The load reads the current values, so a waiting change is covered.
        stopWaiting();
        // The first load sends them anyway, for the page and selection the app asked for.
        if (isMounted) {
            if (!props.keepSelection && selected.value.length) select([]);
            options.toFirstPage?.();
        }
        return load();
    };
    /** For values the user types: waits for `filter-debounce`. */
    const startOverSoon = () => {
        stopWaiting();
        const delay = props.filterDebounce ?? 0;
        if (isMounted && delay > 0) timer = setTimeout(startOver, delay);
        else startOver();
    };
    // With a change waiting, the reload would show its rows on the old page.
    const reload = () => (timer === undefined ? load() : startOver());

    // As query strings: a parent's inline `:params="{ ... }"` is a new object each render.
    watch(
        [() => props.action, () => props.method, () => objectToQueryString(props.params ?? {})],
        startOver
    );
    watch(
        [() => objectToQueryString(store.filters[id.value] ?? {}), () => props.search],
        startOverSoon
    );

    // Ids match loosely: a route's `"7"` finds the row with id `7`.
    const isSame = (value: unknown, itemId: string | number) =>
        value != null && String(value) === String(itemId);
    // By `item-value`, then by `id`, which works whatever the `item-value` is.
    const findRow = (itemId: string | number) => {
        const findBy = (key: unknown) =>
            items.value.findIndex((row) => isSame(readItemKey(row, key), itemId));
        const index = findBy(options.itemValue());
        const found = index < 0 ? findBy("id") : index;
        if (found < 0)
            console.error(
                `[@qnx/vuetify] No loaded row has id "${itemId}" in the list "${id.value}".`
            );
        return found;
    };
    const mounted: MountedList = {
        get id() {
            return id.value;
        },
        reload,
        reset: startOver,
        updateItem: (itemId, value, key) => {
            const index = findRow(itemId);
            if (index < 0) return;
            if (key === undefined) items.value[index] = value as TItem;
            else (items.value[index] as Record<string, unknown>)[key] = value;
        },
        removeItem: (itemId) => {
            const index = findRow(itemId);
            if (index < 0) return mounted.deselect(itemId);
            const [row] = items.value.splice(index, 1);
            total.value--;
            mounted.deselect((readItemKey(row, options.itemValue()) as string) ?? itemId);
        },
        deselect: (itemId) => {
            // It holds item values, or whole rows with `return-object`.
            const key = options.itemValue() ?? "id";
            const kept = selected.value.filter(
                (value) => !isSame(readItemKey(value, key) ?? value, itemId)
            );
            if (kept.length < selected.value.length) select(kept);
        }
    };
    store.mounted.add(mounted);

    onMounted(() => {
        isMounted = true;
        load();
    });
    onBeforeUnmount(() => {
        isMounted = false;
        stopWaiting();
        store.mounted.delete(mounted);
    });

    return { id, items, total, loading, error, fetchRows, selected, select, load, reload };
};
