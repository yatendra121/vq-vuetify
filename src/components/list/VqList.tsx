import {
    defineComponent,
    provide,
    reactive,
    ref,
    watch,
    type PropType,
    type VNodeChild
} from "vue";

import { useLocale, type ComponentSlots } from "vuetify";
import { VInfiniteScroll, VList, VListItem } from "vuetify/components";
import type { VInfiniteScrollSlots } from "vuetify/types";
import { renderLoadError, type VqLoadErrorSlotProps } from "../loadError";
import { useVqText } from "../../config/locale";
import { BuiltInLoadMoreBtn } from "./VqListLoadMoreBtn";
import { listProps, useList } from "../../composables/useList";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { readItemKey } from "../../utils/itemValue";
import { vqListKey, type VqListLoadStatus } from "../../composables/context";
import type { EmitsOf, OwnComponent, TemplateComponent, VSlots } from "../../types";

const ownListProps = {
    /** Items fetched per page; changing it reloads from the first page. */
    itemsPerPage: {
        type: [Number, String] as PropType<number | string>,
        default: 10
    },
    /** VList's selected items' values, for `v-model:selected` with `selectable`. */
    selected: {
        type: Array as PropType<unknown[]>,
        default: undefined
    },
    /**
     * Shows a "Load more" button below the list until every item is loaded. Ignored
     * when a `load-more` slot is given, with `infinite`, or while a `VqListLoadMoreBtn`
     * is in the list; turn it off to load pages yourself with the `loadMore` slot prop.
     */
    loadMoreBtn: {
        type: Boolean,
        default: true
    },
    /**
     * Loads the next page as the end of the list scrolls into view, with Vuetify's
     * `VInfiniteScroll`, instead of showing a load-more button. Its `loading`, `empty`
     * and `error` slots can be given to VqList.
     */
    infinite: {
        type: Boolean,
        default: false
    },
    /** Props for the VInfiniteScroll of `infinite`, such as `{ height: 400 }` or `{ mode: "manual" }`. */
    infiniteProps: {
        type: Object as PropType<VInfiniteScrollProps>
    }
};

interface ListEvents {
    /** A request failed. Superseded (aborted) requests don't emit. Logged to the console when nothing listens. */
    onError?: (error: unknown) => any;
    /** The selection changed. */
    // `any[]`, as VqDataTable's `update:modelValue`: `v-model:selected` binds the values
    // `item-value` picks to the app's own array.
    "onUpdate:selected"?: (value: any[]) => any;
}
const listEmits: EmitsOf<ListEvents> = { error: () => true, "update:selected": () => true };

interface ListExposed {
    /** Fetches from the first page again. */
    reload: () => Promise<void>;
    /**
     * Fetches the next page; while one is loading it waits for that one instead, and once
     * finished it does nothing. Resolves to `"ok"`, `"empty"` or `"error"`.
     */
    loadMore: () => Promise<VqListLoadStatus>;
}

const VqListImpl = defineComponent({
    name: "VqList",
    // Attrs go to the VList, not to the load-more button rendered beside it.
    inheritAttrs: false,
    props: { ...listProps, ...ownListProps },
    emits: listEmits,
    setup(ownProps, { attrs, slots, emit, expose }) {
        const { props, defaults, given, nested } = useVqDefaults(ownProps);
        const itemValue = () => given("VList", "itemValue");
        const finished = ref(false);
        const { items, loading, error, fetchRows, selected, select, load, reload } =
            useList<unknown>({
                props,
                itemValue,
                selection: () => props.selected,
                onSelect: (value) => emit("update:selected", value),
                // Always from page 1: the pages after it are appended by `loadMore`.
                load: async () => {
                    listOptions.page = 1;
                    await fetchPage();
                    // An infinite scroll stops asking for pages once told "empty"; the list
                    // restarted. Not after a failure: a reset scroll whose end is in view asks
                    // again at once, which would retry without end while the server is down.
                    if (error.value === undefined) infiniteScroll.value?.reset();
                },
                onError: (e) => {
                    // A failed first page leaves the rows of another filter, search or
                    // endpoint, which would pass for the requested ones. A later page keeps
                    // what is loaded.
                    if (listOptions.page === 1) {
                        items.value = [];
                        finished.value = false;
                    }
                    emit("error", e);
                }
            });

        const text = useVqText();
        const infiniteScroll = ref<{ reset: () => void }>();

        const { t } = useLocale();

        // A `null` prop gets no default from Vue; it means the default here.
        const itemsPerPageProp = () => Number(props.itemsPerPage ?? 10);
        const listOptions = reactive({
            page: 1,
            itemsPerPage: itemsPerPageProp()
        });

        // The latest page request, which a repeat loadMore waits for instead of sending another.
        let pending: Promise<void> = Promise.resolve();
        const fetchPage = () => (pending = requestPage());
        // The rows loaded since page 1: their ids, and how many. With fewer in `items`, some
        // were removed since.
        const seen = new Set<unknown>();
        let loadedRows = 0;
        const rowId = (row: unknown) => readItemKey(row, itemValue()) ?? readItemKey(row, "id");
        const requestPage = async () => {
            const { page: next, itemsPerPage: size } = listOptions;
            // Rows removed with `removeItem()` are usually gone from the server too, where the
            // later ones moved up into the pages already loaded. Those pages are read again
            // for the rows not seen yet, or the next page would skip them.
            const removed = next === 1 ? 0 : Math.max(loadedRows - items.value.length, 0);
            for (let page = Math.max(next - Math.ceil(removed / size), 1); page <= next; page++) {
                if (page === next) loadedRows -= removed;
                const loaded = await fetchRows({ page, itemsPerPage: size }, (res) => {
                    if (next === 1) {
                        seen.clear();
                        loadedRows = 0;
                        items.value = [];
                    }
                    const rows =
                        page < next ? res.items.filter((row) => !seen.has(rowId(row))) : res.items;
                    rows.forEach((row) => seen.add(rowId(row)));
                    loadedRows += rows.length;
                    items.value = [...items.value, ...rows];
                    // Without a total, a short page is the last one.
                    finished.value =
                        res.total !== undefined
                            ? size * page >= res.total
                            : res.items.length < size;
                    if (page === next) listOptions.page++;
                });
                if (!loaded || finished.value) return;
            }
        };

        watch(itemsPerPageProp, (val) => {
            listOptions.itemsPerPage = val;
            load();
        });

        // Public: a repeat call (scroll handlers fire often) must not abort the
        // in-flight page or request past the end. Resolves once the page is in.
        const loadMore = async (): Promise<VqListLoadStatus> => {
            if (finished.value) return "empty";
            if (loading.value) await pending;
            // Nothing loaded yet: join the first load instead of sending another.
            else if (listOptions.page === 1) await load();
            else await fetchPage();
            return error.value !== undefined ? "error" : finished.value ? "empty" : "ok";
        };

        expose({ reload, loadMore });

        // VqListLoadMoreBtns the app placed in the list, such as in the default slot as
        // 0.9 needed: while there is one, the list doesn't add its own.
        const appLoadMoreBtns = ref(0);
        provide(vqListKey, {
            loading,
            finished,
            loadMore,
            addLoadMoreBtn: () => {
                appLoadMoreBtns.value++;
                return () => appLoadMoreBtns.value--;
            }
        });

        return () => {
            const {
                default: defaultSlot,
                "load-more": loadMoreSlot,
                loading: loadingSlot,
                empty: emptySlot,
                error: errorSlot,
                "no-data": noDataSlot,
                ...listSlots
            } = slots;
            // Getters, so only what a slot reads is tracked: a list without slots doesn't
            // render again, with each of its items, when `loading` turns on.
            const slotProps: VqListSlotProps = {
                get items() {
                    return items.value;
                },
                loadMore,
                get finished() {
                    return finished.value;
                },
                get loading() {
                    return loading.value;
                },
                get error() {
                    return error.value;
                }
            };
            const showError = (retry: () => void) =>
                renderLoadError(text, errorSlot, error.value, retry, nested("VBtn"));

            // Loaded, and nothing came back.
            const noData =
                finished.value && !loading.value && items.value.length === 0
                    ? (noDataSlot?.() ?? <VListItem title={t("$vuetify.noDataText")} />)
                    : undefined;

            // Only take over VList's default slot when given content, so it can
            // still render `items` itself (item-title / item-value attrs).
            const list = (
                <VList
                    items={items.value}
                    selected={selected.value}
                    onUpdate:selected={select}
                    v-slots={
                        noData
                            ? { ...listSlots, default: () => noData }
                            : defaultSlot
                              ? { ...listSlots, default: () => defaultSlot(slotProps) }
                              : listSlots
                    }
                    // In VInfiniteScroll, a flex column, the list would shrink to its height
                    // and scroll itself (VList is `overflow: auto`): the end of the scroll
                    // would stay in view and every page load at once. At full height, the
                    // VInfiniteScroll scrolls instead.
                    style={props.infinite ? { flexShrink: 0 } : undefined}
                    {...defaults.value}
                    {...attrs}
                />
            );

            const more = loadMoreSlot
                ? loadMoreSlot(slotProps)
                : error.value !== undefined && !loading.value && !props.infinite
                  ? showError(() => loadMore())
                  : !props.infinite &&
                    props.loadMoreBtn &&
                    !appLoadMoreBtns.value && (
                        <div class="d-flex justify-center pa-2">
                            <BuiltInLoadMoreBtn />
                        </div>
                    );

            if (!props.infinite) return [list, more];

            return [
                <VInfiniteScroll
                    ref={infiniteScroll}
                    {...props.infiniteProps}
                    onLoad={({ done }: { done: (status: VqListLoadStatus) => void }) =>
                        loadMore().then(done)
                    }
                    v-slots={{
                        default: () => list,
                        loading: loadingSlot,
                        empty: emptySlot,
                        // Without an error slot VInfiniteScroll shows nothing, leaving no way to retry.
                        // Its retry props reset the side's status before loading again.
                        error: ({ props: retry }: { props: Record<string, any> }) =>
                            showError(() => retry.onClick())
                    }}
                />,
                more
            ];
        };
    }
}) as OwnComponent<typeof listProps & typeof ownListProps, ListEvents, ListExposed>;

type VInfiniteScrollProps = Omit<InstanceType<typeof VInfiniteScroll>["$props"], "onLoad">;

/** VList for items of type `TItem`. Its props are only those the item type is in. */
type TypedVList<TItem> = InstanceType<typeof VList<unknown, unknown, unknown, readonly TItem[]>>;

// The props that take a function of an item.
type ItemCallbackProps = "itemTitle" | "itemValue" | "itemChildren" | "itemProps";

/** Props of VqList's `default` and `load-more` slots. */
export interface VqListSlotProps<TItem = any> {
    /** Every item loaded so far. */
    items: TItem[];
    /**
     * Fetches the next page; while one is loading it waits for that one instead, and once
     * finished it does nothing. Resolves to `"ok"`, `"empty"` or `"error"`, as
     * VInfiniteScroll's `done` takes them.
     */
    loadMore: () => Promise<VqListLoadStatus>;
    /** All items are loaded. */
    finished: boolean;
    /** A page is being fetched. */
    loading: boolean;
    /** What the last request threw, until a page loads; else undefined. */
    error: unknown;
}

interface VqListOwnSlots<TItem> {
    /** Renders the loaded items itself, instead of VList. */
    default?: (props: VqListSlotProps<TItem>) => VNodeChild;
    /** Replaces the "Load more" button below the list. */
    "load-more"?: (props: VqListSlotProps<TItem>) => VNodeChild;
    /** Replaces the "No data available" row shown when the list loaded no items. */
    "no-data"?: () => VNodeChild;
    /** Replaces the message and retry button shown when a page fails to load. */
    error?: (props: VqLoadErrorSlotProps) => VNodeChild;
    /** With `infinite`, replaces the progress circle shown while a page loads. */
    loading?: ComponentSlots<VInfiniteScrollSlots>["loading"];
    /** With `infinite`, replaces the "No more" text shown once every item is loaded. */
    empty?: ComponentSlots<VInfiniteScrollSlots>["empty"];
}

/**
 * VqList's template type, with items of type `TItem` in its slots and in the props that take
 * a function of an item, such as `item-title`.
 */
export type VqListComponent<TItem = any> = typeof VqListImpl &
    TemplateComponent<
        Omit<
            InstanceType<typeof VList>["$props"],
            "items" | "v-slots" | "selected" | "onUpdate:selected" | ItemCallbackProps
        > &
            Pick<TypedVList<TItem>["$props"], ItemCallbackProps> &
            InstanceType<typeof VqListImpl>["$props"] &
            VSlots<
                Omit<NonNullable<TypedVList<TItem>["$props"]["v-slots"]>, "default"> &
                    VqListOwnSlots<TItem>
            >,
        Omit<TypedVList<TItem>["$slots"], "default"> & VqListOwnSlots<TItem>
    >;

/**
 * A `v-list` that fetches its own items from `action` page by page, with a "Load more"
 * button below it that appends the next page (or `loadMore` from the slots). Takes every
 * VList prop, event and slot except `items`, which it supplies itself.
 *
 * For typed items in slots, use `useVqList<Item>()`.
 */
export const VqList = VqListImpl as VqListComponent;
/**
 * The instance a template ref to `VqList` holds, with `reload()` to fetch from the first
 * page again and `loadMore()` to append the next page.
 */
export type VqList = InstanceType<typeof VqList>;

/**
 * Returns `VqList` typed for items of `TItem`, so `items` in the `default` and
 * `load-more` slots is `TItem[]` instead of `any[]`.
 *
 * @example
 * const UserList = useVqList<User>();
 * // <UserList id="users" action="users" v-slot="{ items }">
 * //     <v-list-item v-for="user in items" :key="user.id" :title="user.name" />
 * // </UserList>
 */
export function useVqList<TItem = unknown>() {
    // Item types exist only for the type checker, so this is VqList itself.
    return VqListImpl as unknown as VqListComponent<TItem>;
}
