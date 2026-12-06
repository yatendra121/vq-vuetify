import {
    defineComponent,
    reactive,
    onMounted,
    onBeforeUnmount,
    PropType,
    computed,
    watch,
    toRaw,
    toRefs,
    ref,
    VNode
} from "vue";

import { VBtn, VInfiniteScroll, VList } from "vuetify/components";
import { useVqText } from "../../config/locale";
import { VqListLoadMoreBtn } from "./VqListLoadMoreBtn";
import { useListRepository } from "../../composables/useListItems";
import { useListFilter } from "../../composables/useListFilter";
import { useListFetch } from "../../composables/useListFetch";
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
        /** Delay in ms before a filter change refetches. */
        filterDebounce: {
            type: Number as PropType<number>,
            default: 0
        },
        /**
         * Shows a "Load more" button below the list until every item is loaded. Ignored
         * when a `load-more` slot is given or with `infinite`; turn it off to load pages
         * yourself with the `loadMore` slot prop.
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
            type: Object as PropType<VInfiniteScrollProps>,
            default: undefined
        }
    },
    emits: {
        /** A request failed. Superseded (aborted) requests don't emit. */
        error: (_error: unknown) => true
    },
    setup(props, { attrs, slots, emit, expose }) {
        const autoId = useAutoId("vq-list");
        const listId = computed(() => props.id ?? autoId);
        const filterId = computed(() => `${listId.value}_filter`);
        provideTableListId(listId);

        //Collect global values of list based on filter id
        const { removeList, collectListValues } = useListRepository(filterId.value);
        const { items, finished, loading } = toRefs(collectListValues<TValue>());

        let failed = false;
        const { fetchPage: fetchItems } = useListFetch(loading, (e) => {
            failed = true;
            emit("error", e);
        });
        const text = useVqText();
        const infiniteScroll = ref<{ reset: () => void }>();
        onBeforeUnmount(removeList);

        const listOptions = reactive({
            page: 1,
            page_size: props.pageSize
        });

        const reloadFromFirstPage = async () => {
            listOptions.page = 1;
            await fetchPage();
            // An infinite scroll stops asking for pages once told "empty"; the list restarted.
            infiniteScroll.value?.reset();
        };

        const { values: formFilterData } = useListFilter(filterId.value, {
            onChange: reloadFromFirstPage,
            onReload: reloadFromFirstPage,
            onReset: reloadFromFirstPage,
            debounce: () => props.filterDebounce
        });

        watch(
            () => props.pageSize,
            (val) => {
                listOptions.page_size = val;
                reloadFromFirstPage();
            }
        );
        watch(() => props.action, reloadFromFirstPage);

        // The latest page request, which a repeat loadMore waits for instead of sending another.
        let pending: Promise<void> = Promise.resolve();
        const fetchPage = () => (pending = requestPage());
        const requestPage = async () => {
            failed = false;
            const res = await fetchItems(
                props.action,
                { ...toRaw(formFilterData.value ?? {}), ...toRaw(listOptions) },
                props.method
            );
            if (!res) return;
            items.value = listOptions.page === 1 ? res.items : [...items.value, ...res.items];
            finished.value = listOptions.page_size * listOptions.page >= res.total;
            listOptions.page++;
        };

        // Public: a repeat call (scroll handlers fire often) must not abort the
        // in-flight page or request past the end. Resolves once the page is in.
        const loadMore = async (): Promise<VqListLoadStatus> => {
            if (finished.value) return "empty";
            if (!loading.value) fetchPage();
            await pending;
            return failed ? "error" : finished.value ? "empty" : "ok";
        };

        onMounted(fetchPage);
        expose({ reload: reloadFromFirstPage, loadMore });

        provideVqList({
            loading,
            finished,
            tableListId: listId.value,
            loadMore
        });

        return () => {
            const {
                default: defaultSlot,
                "load-more": loadMoreSlot,
                loading: loadingSlot,
                empty: emptySlot,
                error: errorSlot,
                ...listSlots
            } = slots;
            const slotProps = {
                items: items.value,
                loadMore,
                finished: finished.value,
                loading: loading.value
            };

            // Only take over VList's default slot when given content, so it can
            // still render `items` itself (item-title / item-value attrs).
            const list = (
                <VList
                    items={items.value}
                    v-slots={
                        defaultSlot
                            ? { ...listSlots, default: () => defaultSlot(slotProps) }
                            : listSlots
                    }
                    {...attrs}
                />
            );

            const more = loadMoreSlot
                ? loadMoreSlot(slotProps)
                : !props.infinite &&
                  props.loadMoreBtn && (
                      <div class="d-flex justify-center pa-2">
                          <VqListLoadMoreBtn />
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
                        error:
                            errorSlot ??
                            (({ props: retry }: { props: Record<string, unknown> }) => (
                                <VBtn variant="outlined" {...retry} text={text("loadMore")} />
                            ))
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
}

/** VqList's template type, with items of type `TItem` in its slots. */
export type VqListComponent<TItem = any> = typeof VqListImpl &
    TemplateComponent<
        Omit<VListInstance<TItem>["$props"], "items"> &
            ComponentInstance<typeof VqListImpl>["$props"],
        Omit<VListInstance<TItem>["$slots"], "default"> & {
            default?: (props: VqListSlotProps<TItem>) => VNode[];
            "load-more"?: (props: VqListSlotProps<TItem>) => VNode[];
        } & Pick<VInfiniteScrollInstance["$slots"], "loading" | "empty" | "error">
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
