import {
    defineComponent,
    reactive,
    onBeforeUnmount,
    PropType,
    computed,
    watch,
    toRaw,
    toRefs,
    ref,
    shallowRef,
    type VNodeChild
} from "vue";

import { useLocale } from "vuetify";
import { VInfiniteScroll, VList, VListItem } from "vuetify/components";
import { renderLoadError, type VqLoadErrorSlotProps } from "../loadError";
import { withoutIds } from "../../utils/selection";
import { useVqText } from "../../config/locale";
import { BuiltInLoadMoreBtn } from "./VqListLoadMoreBtn";
import { useStoredList } from "../../composables/useListItems";
import { useListFilter } from "../../composables/useListFilter";
import { useListFetch, useQueuedLoad, watchParams } from "../../composables/useListFetch";
import { useVqDefaults } from "../../composables/useVqDefaults";
import {
    useAutoId,
    provideTableListId,
    provideVqList,
    type VqListLoadStatus
} from "../../composables/context";
import type { ComponentInstance, HttpMethod, TemplateComponent } from "../../types";

type TValue = unknown;
const VqListImpl = defineComponent({
    name: "VqList",
    // Attrs go to the VList, not to the load-more button rendered beside it.
    inheritAttrs: false,
    props: {
        /**
         * Identifies the list, needed only to link it: a `VqTableFilter` with the same `id`
         * filters it, and `useVqListControls(id)` reloads it or changes its rows. Generated
         * when not set.
         */
        id: {
            type: String as PropType<string>,
            default: undefined
        },
        /**
         * URL the items are fetched from. The query string carries the filter values,
         * `page` and `page_size`. The response is `{ data: Item[], total: number }`, as
         * `@qnx/response` sends a page, or `{ data: { data: Item[], total: number } }`.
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
        /** Items fetched per page; changing it reloads from the first page. */
        pageSize: {
            type: Number as PropType<number>,
            default: 10
        },
        /**
         * Text sent as `search` in the query; a change refetches from the first page, after
         * `filter-debounce`. Handy for a search field above the list without a `VqTableFilter`.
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
         * `createVuetify({ defaults: { VqList: { filterDebounce } } })`.
         */
        filterDebounce: {
            type: Number as PropType<number>,
            default: undefined
        },
        /**
         * Hides the "No data available" row shown when the list loaded no items. The
         * `no-data` slot replaces that row.
         */
        hideNoData: {
            type: Boolean,
            default: false
        },
        /** VList's selected items' values, for `v-model:selected` with `selectable`. */
        selected: {
            type: Array as PropType<unknown[]>,
            default: undefined
        },
        /**
         * Keeps the selection when the list starts over for a filter, `search`, `params` or
         * `action` change. By default it is cleared then, as the selected items may no
         * longer be in the list.
         */
        keepSelection: {
            type: Boolean,
            default: false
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
    },
    emits: {
        /** A request failed. Superseded (aborted) requests don't emit. Logged to the console when nothing listens. */
        error: (_error: unknown) => true,
        /** The selection changed. */
        // `any[]`, as VqDataTable's `update:modelValue`: `v-model:selected` binds the values
        // `item-value` picks to the app's own array.
        "update:selected": (_value: any[]) => true
    },
    setup(ownProps, { attrs, slots, emit, expose }) {
        const { props, defaults, inner } = useVqDefaults(ownProps, "VqList");
        const autoId = useAutoId("vq-list");
        const listId = computed(() => props.id ?? autoId);
        const filterId = computed(() => `${listId.value}_filter`);
        provideTableListId(listId);

        // The key of a row's id: the `item-value` VList gets.
        const itemValue = (): unknown =>
            attrs.itemValue ??
            attrs["item-value"] ??
            defaults.value.itemValue ??
            inner("VList").itemValue;

        // The rows, kept in the store under the list's id for useVqListControls.
        const { items, finished, loading } = toRefs(useStoredList<TValue>(() => filterId.value, itemValue));

        // The failure of the last request; the list shows it with a retry button.
        const error = shallowRef<unknown>();
        const { fetchPage: fetchItems } = useListFetch(loading, (e) => {
            error.value = e;
            // A failed first page leaves the rows of another filter, search or endpoint,
            // which would pass for the requested ones. A later page keeps what is loaded.
            if (listOptions.page === 1) {
                items.value = [];
                finished.value = false;
            }
            emit("error", e);
        });

        const selected = ref<unknown[] | undefined>(props.selected);
        watch(
            () => props.selected,
            (value) => (selected.value = value)
        );
        const select = (value: unknown[]) => {
            selected.value = value;
            emit("update:selected", value);
        };
        const text = useVqText();
        const infiniteScroll = ref<{ reset: () => void }>();

        const debounce = () => props.filterDebounce ?? 0;
        const { t } = useLocale();

        const listOptions = reactive({
            page: 1,
            // A `null` prop gets no default from Vue; it means the default here.
            page_size: props.pageSize ?? 10
        });

        // The latest page request, which a repeat loadMore waits for instead of sending another.
        let pending: Promise<void> = Promise.resolve();
        const fetchPage = () => (pending = requestPage());
        const requestPage = async () => {
            const search = props.search;
            await fetchItems(
                {
                    action: props.action,
                    params: {
                        ...toRaw(formFilterData.value ?? {}),
                        ...props.params,
                        ...(search ? { search } : {}),
                        ...toRaw(listOptions)
                    },
                    method: props.method
                },
                (res) => {
                    error.value = undefined;
                    items.value =
                        listOptions.page === 1 ? res.items : [...items.value, ...res.items];
                    // Without a total, a short page is the last one.
                    finished.value =
                        res.total !== undefined
                            ? listOptions.page_size * listOptions.page >= res.total
                            : res.items.length < listOptions.page_size;
                    listOptions.page++;
                }
            );
        };

        // Every reason to start over in one tick (filter, search, params, action) sends one
        // request, and the first one waits for the mount.
        const { request: reloadFromFirstPage, isMounted } = useQueuedLoad(async () => {
            listOptions.page = 1;
            await fetchPage();
            // An infinite scroll stops asking for pages once told "empty"; the list restarted.
            // Not after a failure: a reset scroll whose end is in view asks again at once,
            // which would retry without end while the server is down.
            if (error.value === undefined) infiniteScroll.value?.reset();
        });

        // Other items: start over, without the selection.
        const startOver = () => {
            const hasSelection = (selected.value?.length ?? 0) > 0;
            if (isMounted() && !props.keepSelection && hasSelection) select([]);
            return reloadFromFirstPage();
        };

        const { values: formFilterData } = useListFilter(() => filterId.value, {
            onChange: startOver,
            onReload: reloadFromFirstPage,
            onReset: startOver,
            onRemoved: (ids) => {
                if (!Array.isArray(selected.value)) return;
                const kept = withoutIds(
                    selected.value,
                    ids,
                    itemValue()
                );
                if (kept.length !== selected.value.length) select(kept);
            },
            debounce
        });

        watch(
            () => props.pageSize ?? 10,
            (val) => {
                listOptions.page_size = val;
                reloadFromFirstPage();
            }
        );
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

        // Public: a repeat call (scroll handlers fire often) must not abort the
        // in-flight page or request past the end. Resolves once the page is in.
        const loadMore = async (): Promise<VqListLoadStatus> => {
            if (finished.value) return "empty";
            if (loading.value) await pending;
            // Nothing loaded yet: join the first load instead of sending another.
            else if (listOptions.page === 1) await reloadFromFirstPage();
            else await fetchPage();
            return error.value !== undefined ? "error" : finished.value ? "empty" : "ok";
        };

        expose({ reload: reloadFromFirstPage, loadMore });

        // VqListLoadMoreBtns the app placed in the list, such as in the default slot as
        // 0.9 needed: while there is one, the list doesn't add its own.
        const appLoadMoreBtns = ref(0);
        provideVqList({
            loading,
            finished,
            // A getter, so it follows a changed `id`.
            get tableListId() {
                return listId.value;
            },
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
                renderLoadError(
                    text,
                    errorSlot as ((p: VqLoadErrorSlotProps) => VNodeChild) | undefined,
                    error.value,
                    retry
                );

            // Loaded, and nothing came back.
            const noData =
                finished.value && !loading.value && items.value.length === 0 && !props.hideNoData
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
});

type VInfiniteScrollInstance = ComponentInstance<typeof VInfiniteScroll>;
type VInfiniteScrollProps = Omit<VInfiniteScrollInstance["$props"], "onLoad">;

type VListInstance<TItem = any> = ComponentInstance<
    typeof VList<unknown, unknown, unknown, readonly TItem[]>
>;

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

// Props come from the plain type: instantiating Vuetify's generic constructor keeps only
// some of them (no `show-select`, `density`...). The instantiated type still types slots.
type VqListSlots<TItem> = Omit<VListInstance<TItem>["$slots"], "default"> & {
    default?: (props: VqListSlotProps<TItem>) => VNodeChild;
    "load-more"?: (props: VqListSlotProps<TItem>) => VNodeChild;
    /** Replaces the "No data available" row shown when the list loaded no items. */
    "no-data"?: () => VNodeChild;
    /** Replaces the message and retry button shown when a page fails to load. */
    error?: (props: VqLoadErrorSlotProps) => VNodeChild;
} & Pick<VInfiniteScrollInstance["$slots"], "loading" | "empty">;

/** VqList's template type, with items of type `TItem` in its slots. */
export type VqListComponent<TItem = any> = typeof VqListImpl &
    TemplateComponent<
        // VList's `selected` comes out as `undefined` from its uninstantiated generic type.
        Omit<
            InstanceType<typeof VList>["$props"],
            "items" | "v-slots" | "selected" | "onUpdate:selected"
        > &
            ComponentInstance<typeof VqListImpl>["$props"] & {
                /** VqList's slots, for TSX. */
                "v-slots"?: Partial<VqListSlots<TItem>>;
            },
        VqListSlots<TItem>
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
export type VqList = ComponentInstance<typeof VqListImpl> & {
    reload: () => Promise<void>;
    loadMore: () => Promise<VqListLoadStatus>;
};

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
