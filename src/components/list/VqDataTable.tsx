import {
    computed,
    ref,
    shallowRef,
    type VNodeChild,
    defineComponent,
    toRaw,
    reactive,
    toRefs,
    PropType,
    watch,
    onBeforeUnmount
} from "vue";

import { VDataTableServer } from "vuetify/components";
import type { DataTableHeader } from "vuetify";
import { useStoredList } from "../../composables/useListItems";
import { useListFilter } from "../../composables/useListFilter";
import { useListFetch, useQueuedLoad, watchParams } from "../../composables/useListFetch";
import { useAutoId, provideTableListId } from "../../composables/context";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { useVqText } from "../../config/locale";
import { renderLoadError, type VqLoadErrorSlotProps } from "./loadError";
import { withoutIds } from "../../utils/selection";
import type { ComponentInstance, HttpMethod, TemplateComponent } from "../../types";

type TValue = unknown;

const SERIAL_KEY = "__vqSerialNo";
const SERIAL_HEADER: DataTableHeader = {
    title: "#",
    key: SERIAL_KEY,
    sortable: false
};
interface SortByValue {
    key: string;
    order: "asc" | "desc";
}

const VqDataTableImpl = defineComponent({
    name: "VqDataTable",
    // Attrs are spread by hand, so `headers` can be extended with the serial column.
    inheritAttrs: false,
    props: {
        /**
         * Identifies the table, needed only to link it: a `VqTableFilter` with the same `id`
         * filters it, and `useVqListControls(id)` reloads it or changes its rows. Generated
         * when not set.
         */
        id: {
            type: String as PropType<string>,
            default: undefined
        },
        /**
         * URL the rows are fetched from. The query string carries the filter values,
         * `page`, `itemsPerPage` and `sortBy`. The response is `{ data: Row[], total: number }`,
         * as `@qnx/response` sends a page, or `{ data: { data: Row[], total: number } }`.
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
        /** Page shown first; later changes move the table to that page. */
        page: {
            type: Number as PropType<number>,
            default: 1
        },
        /** Rows per page. */
        itemsPerPage: {
            type: Number as PropType<number>,
            default: 10
        },
        /** Initial sort, e.g. `[{ key: "name", order: "asc" }]`; the user can change it from the column headers. */
        sortBy: {
            type: Array as PropType<SortByValue[]>,
            default: () => []
        },
        /**
         * Text sent as `search` in the query; a change refetches from the first page, after
         * `filter-debounce`. Handy for a search field above the table without a `VqTableFilter`.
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
         * `createVuetify({ defaults: { VqDataTable: { filterDebounce } } })`.
         */
        filterDebounce: {
            type: Number as PropType<number>,
            default: undefined
        },
        /**
         * Adds a first `#` column numbering the rows across pages (11, 12, ... on page 2
         * of 10). Needs `headers`; with an `item` slot, render `VqSerialNo` in it instead.
         */
        serialNo: {
            type: Boolean,
            default: false
        },
        /**
         * Colour of the progress bar shown while a page loads. Defaults to `primary`, or to
         * `createVuetify({ defaults: { VqDataTable: { loadingColor } } })`.
         */
        loadingColor: {
            type: String as PropType<string>,
            default: undefined
        },
        /** The selected rows' `item-value`s, for `v-model` with `show-select`. */
        modelValue: {
            type: Array as PropType<unknown[]>,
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
    },
    emits: {
        /** A request failed. Superseded (aborted) requests don't emit. Logged to the console when nothing listens. */
        error: (_error: unknown) => true,
        /** The selection changed. */
        // `any[]`: the values are whatever `item-value` picks, which nothing here can check,
        // and `v-model` must still bind them to the app's own array, such as `number[]`.
        "update:modelValue": (_value: any[]) => true
    },
    setup(props, { attrs, slots, emit, expose }) {
        const autoId = useAutoId("vq-table");
        const listId = computed(() => props.id ?? autoId);
        const filterId = computed(() => `${listId.value}_filter`);
        const defaults = useVqDefaults("VqDataTable");
        const debounce = () =>
            props.filterDebounce ?? (defaults.option("filterDebounce") as number | undefined) ?? 0;

        // A `null` prop (`:sort-by="null"`) gets no default from Vue; it means the default here.
        const pageProp = () => props.page ?? 1;
        const itemsPerPageProp = () => props.itemsPerPage ?? 10;
        const sortByProp = () => props.sortBy ?? [];

        const defaultOptions = reactive({
            page: pageProp(),
            itemsPerPage: itemsPerPageProp(),
            sortBy: sortByProp()
        });

        provideTableListId(listId);

        // The rows, kept in the store under the list's id for useVqListControls.
        const { items, loading, totalItems } = toRefs(useStoredList<TValue>(() => filterId.value));
        // The failure of the last request; the table shows it with a retry button.
        const error = shallowRef<unknown>();
        const { fetchPage } = useListFetch(loading, (e) => {
            error.value = e;
            // Rows of another page or filter would pass for the requested ones.
            items.value = [];
            emit("error", e);
        });
        const text = useVqText();

        const selected = ref<unknown[]>(props.modelValue ?? []);
        watch(
            () => props.modelValue,
            (value) => (selected.value = value ?? [])
        );
        const select = (value: unknown[]) => {
            selected.value = value;
            emit("update:modelValue", value);
        };

        const loadItems = async () => {
            const search = props.search;
            await fetchPage(
                {
                    action: props.action,
                    params: {
                        ...toRaw(formFilterData.value ?? {}),
                        ...props.params,
                        ...(search ? { search } : {}),
                        page: defaultOptions.page,
                        itemsPerPage: defaultOptions.itemsPerPage,
                        sortBy: defaultOptions.sortBy.map((item) => ({
                            [item.key]: item.order
                        }))
                    },
                    method: props.method
                },
                (page) => {
                    error.value = undefined;
                    items.value = page.items;
                    totalItems.value = page.total ?? page.items.length;
                }
            );
        };
        // Every trigger in a tick (an options change, a filter change, a page reset) sends
        // one request with the state as it is then.
        const { request: load, isMounted } = useQueuedLoad(loadItems);

        const reloadFromFirstPage = () => {
            // Before the first load, keep the page the table was asked to start on.
            if (isMounted()) defaultOptions.page = 1;
            return load();
        };

        watch(pageProp, (val) => (defaultOptions.page = val));
        // Another page size makes the current page mean other rows: start from the first.
        const setItemsPerPage = (val: number) => {
            if (val === defaultOptions.itemsPerPage) return;
            defaultOptions.itemsPerPage = val;
            defaultOptions.page = 1;
        };
        watch(itemsPerPageProp, setItemsPerPage);

        // Other rows than paging or sorting gives: start from page 1, without the selection.
        const startOver = () => {
            if (isMounted() && !props.keepSelection && selected.value.length) select([]);
            return reloadFromFirstPage();
        };
        // An inline `:sort-by="[...]"` is a new array on every parent render; only a
        // real change may replace the sort the user picked in the table header.
        watch(sortByProp, (val, oldVal) => {
            if (JSON.stringify(val) !== JSON.stringify(oldVal)) defaultOptions.sortBy = val;
        });

        // Any change to the page, page size or sort loads, from the header, the footer or a prop.
        watch(
            [
                () => defaultOptions.page,
                () => defaultOptions.itemsPerPage,
                () => JSON.stringify(defaultOptions.sortBy)
            ],
            () => load()
        );

        // A different endpoint or other params mean other rows, so the page may not exist.
        watch([() => props.action, () => props.method], startOver);
        watchParams(() => props.params, startOver);

        let searchTimer: ReturnType<typeof setTimeout> | undefined;
        onBeforeUnmount(() => clearTimeout(searchTimer));
        watch(
            () => props.search,
            () => {
                clearTimeout(searchTimer);
                const delay = debounce();
                if (delay > 0) searchTimer = setTimeout(startOver, delay);
                else startOver();
            }
        );

        const { values: formFilterData } = useListFilter(() => filterId.value, {
            onChange: startOver,
            onReload: () => load(),
            onReset: startOver,
            onRemoved: (ids) => {
                const kept = withoutIds(
                    selected.value,
                    ids,
                    attrs.itemValue ?? attrs["item-value"]
                );
                if (kept.length !== selected.value.length) select(kept);
            },
            debounce
        });

        /** Fetches the current page again. */
        const reload = () => load();
        expose({ reload });

        // Rows on earlier pages; itemsPerPage is -1 when one page shows every row.
        const serialOffset = computed(() =>
            defaultOptions.itemsPerPage > 0
                ? (defaultOptions.page - 1) * defaultOptions.itemsPerPage
                : 0
        );
        const serialSlot = {
            [`item.${SERIAL_KEY}`]: ({ index }: { index: number }) => serialOffset.value + index + 1
        };

        return () => {
            const headers = attrs.headers as any[] | undefined;
            const serial = props.serialNo && headers;
            const { error: errorSlot, ...tableSlots } = slots;
            // VDataTableServer shows `no-data` when there are no rows and nothing loading.
            const errorSlots = error.value
                ? {
                      "no-data": () =>
                          renderLoadError(
                              text,
                              errorSlot as ((p: VqLoadErrorSlotProps) => VNodeChild) | undefined,
                              error.value,
                              reload
                          )
                  }
                : {};
            return (
                <VDataTableServer
                    loading={
                        loading.value
                            ? (props.loadingColor ??
                              (defaults.option("loadingColor") as string | undefined) ??
                              "primary")
                            : false
                    }
                    page={defaultOptions.page}
                    itemsPerPage={defaultOptions.itemsPerPage}
                    sortBy={defaultOptions.sortBy}
                    items={items.value}
                    itemsLength={totalItems.value}
                    onUpdate:page={(val: number) => (defaultOptions.page = val)}
                    onUpdate:itemsPerPage={setItemsPerPage}
                    onUpdate:sortBy={(val: SortByValue[]) => (defaultOptions.sortBy = val)}
                    modelValue={selected.value}
                    onUpdate:modelValue={select}
                    v-slots={{ ...(serial ? serialSlot : {}), ...tableSlots, ...errorSlots }}
                    // Tells screen readers the rows are being replaced; VDataTableServer's
                    // progress bar is hidden from them.
                    {...{ "aria-busy": loading.value ? "true" : undefined }}
                    {...defaults.value}
                    {...attrs}
                    headers={serial ? [SERIAL_HEADER, ...headers] : headers}
                ></VDataTableServer>
            );
        };
    }
});

type VDataTableServerProps = InstanceType<typeof VDataTableServer>["$props"];

type VDataTableServerInstance<TItem = any> = ComponentInstance<
    typeof VDataTableServer<readonly TItem[], unknown>
>;

type VqDataTableSlots<TItem> = VDataTableServerInstance<TItem>["$slots"] & {
    /** Replaces the message and retry button shown when a page fails to load. */
    error?: (props: VqLoadErrorSlotProps) => VNodeChild;
};

/** VqDataTable's template type, with rows of type `TItem` in VDataTableServer's slots. */
// Props come from the plain type: instantiating Vuetify's generic constructor keeps only
// some of them (no `show-select`, `density`...). The instantiated type still types slots.
export type VqDataTableComponent<TItem = any> = typeof VqDataTableImpl &
    TemplateComponent<
        Omit<VDataTableServerProps, "items" | "itemsLength" | "modelValue"> &
            ComponentInstance<typeof VqDataTableImpl>["$props"] & {
                /** For TSX: VDataTableServer's slots, and `error`. */
                "v-slots"?: { error?: VqDataTableSlots<TItem>["error"] };
            },
        VqDataTableSlots<TItem>
    >;

/**
 * A server-side `v-data-table` that fetches its own rows from `action`, refetching on
 * paging, sorting and changes to its `VqTableFilter`. Takes every VDataTableServer prop,
 * event and slot except `items` and `itemsLength`, which it supplies itself.
 *
 * For typed rows in slots, use `useVqDataTable<Row>()`.
 */
export const VqDataTable = VqDataTableImpl as VqDataTableComponent;
/** The instance a template ref to `VqDataTable` holds, with `reload()` to fetch the current page again. */
export type VqDataTable = ComponentInstance<typeof VqDataTableImpl> & {
    reload: () => Promise<void>;
};

/**
 * Returns `VqDataTable` typed for rows of `TItem`, so slot props such as `item` in
 * `#item.name="{ item }"` are `TItem` instead of `any`.
 *
 * @example
 * const UserTable = useVqDataTable<User>();
 * // <UserTable id="users" action="users" :headers="headers">
 * //     <template #item.name="{ item }">{{ item.name }}</template>
 * // </UserTable>
 */
export function useVqDataTable<TItem = unknown>() {
    // Row types exist only for the type checker, so this is VqDataTable itself.
    return VqDataTableImpl as unknown as VqDataTableComponent<TItem>;
}
