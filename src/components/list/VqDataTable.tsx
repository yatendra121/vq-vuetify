import {
    computed,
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
import { useListRepository } from "../../composables/useListItems";
import { useListFilter } from "../../composables/useListFilter";
import { useListFetch } from "../../composables/useListFetch";
import { useAutoId, provideTableListId } from "../../composables/context";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance, HttpMethod, TemplateComponent } from "../../types";

type TValue = unknown;

const SERIAL_KEY = "__vqSerialNo";
const SERIAL_HEADER: DataTableHeader = { title: "#", key: SERIAL_KEY, sortable: false };
interface SortByValue {
    key: string;
    order: "asc" | "desc";
}
interface TableOptions {
    page: number;
    itemsPerPage: number;
    sortBy: SortByValue[];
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
        /** Delay in ms before a filter change refetches. */
        filterDebounce: {
            type: Number as PropType<number>,
            default: 0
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
        }
    },
    emits: {
        /** A request failed. Superseded (aborted) requests don't emit. */
        error: (_error: unknown) => true
    },
    setup(props, { attrs, slots, emit, expose }) {
        const autoId = useAutoId("vq-table");
        const listId = computed(() => props.id ?? autoId);
        const filterId = computed(() => `${listId.value}_filter`);
        const defaults = useVqDefaults("VqDataTable", { loadingColor: "primary" });

        const defaultOptions = reactive({
            page: props.page,
            itemsPerPage: props.itemsPerPage,
            sortBy: props.sortBy
        });

        provideTableListId(listId);

        //Collect global values of list based on filter id
        const { removeList, collectListValues } = useListRepository(filterId.value);
        const { items, loading, totalItems } = toRefs(collectListValues<TValue>());
        const { fetchPage } = useListFetch(loading, (e) => emit("error", e));
        onBeforeUnmount(removeList);

        watch(
            () => props.page,
            (val) => (defaultOptions.page = val)
        );
        watch(
            () => props.itemsPerPage,
            (val) => (defaultOptions.itemsPerPage = val)
        );
        // An inline `:sort-by="[...]"` is a new array on every parent render; only a
        // real change may replace the sort the user picked in the table header.
        watch(
            () => props.sortBy,
            (val, oldVal) => {
                if (JSON.stringify(val) !== JSON.stringify(oldVal)) defaultOptions.sortBy = val;
            }
        );

        const reloadFromFirstPage = () => {
            // Moving the table to page 1 makes it emit update:options, which loads
            // that page; loading here as well would send the same request twice.
            if (defaultOptions.page !== 1) defaultOptions.page = 1;
            else loadItems(defaultOptions);
        };

        // A different endpoint has different rows, so the current page may not exist.
        watch(() => props.action, reloadFromFirstPage);

        const { values: formFilterData } = useListFilter(filterId.value, {
            onChange: reloadFromFirstPage,
            onReload: () => reload(),
            onReset: reloadFromFirstPage,
            debounce: () => props.filterDebounce
        });

        const loadItems = async (options: TableOptions) => {
            const page = await fetchPage(
                props.action,
                {
                    ...toRaw(formFilterData.value ?? {}),
                    page: options.page,
                    itemsPerPage: options.itemsPerPage,
                    sortBy: options.sortBy.map((item) => ({ [item.key]: item.order }))
                },
                props.method
            );
            if (!page) return;
            items.value = page.items;
            totalItems.value = page.total;
        };

        /** Fetches the current page again. */
        const reload = () => loadItems(defaultOptions);
        expose({ reload });

        // Rows on earlier pages; itemsPerPage is -1 when one page shows every row.
        const serialOffset = computed(() =>
            defaultOptions.itemsPerPage > 0 ? (defaultOptions.page - 1) * defaultOptions.itemsPerPage : 0
        );
        const serialSlot = {
            [`item.${SERIAL_KEY}`]: ({ index }: { index: number }) => serialOffset.value + index + 1
        };

        return () => {
            const headers = attrs.headers as any[] | undefined;
            const serial = props.serialNo && headers;
            return (
                <VDataTableServer
                    loading={loading.value ? (props.loadingColor ?? defaults.value.loadingColor) : false}
                    page={defaultOptions.page}
                    itemsPerPage={defaultOptions.itemsPerPage}
                    sortBy={defaultOptions.sortBy}
                    items={items.value}
                    itemsLength={totalItems.value}
                    onUpdate:options={loadItems}
                    onUpdate:page={(val: number) => (defaultOptions.page = val)}
                    onUpdate:itemsPerPage={(val: number) => (defaultOptions.itemsPerPage = val)}
                    onUpdate:sortBy={(val: SortByValue[]) => (defaultOptions.sortBy = val)}
                    v-slots={serial ? { ...serialSlot, ...slots } : slots}
                    {...attrs}
                    headers={serial ? [SERIAL_HEADER, ...headers] : headers}
                ></VDataTableServer>
            );
        };
    }
});

type VDataTableServerInstance<TItem = any> = ComponentInstance<
    typeof VDataTableServer<readonly TItem[], unknown>
>;

/** VqDataTable's template type, with rows of type `TItem` in VDataTableServer's slots. */
export type VqDataTableComponent<TItem = any> = typeof VqDataTableImpl &
    TemplateComponent<
        Omit<VDataTableServerInstance<TItem>["$props"], "items" | "itemsLength"> &
            ComponentInstance<typeof VqDataTableImpl>["$props"],
        VDataTableServerInstance<TItem>["$slots"]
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
export type VqDataTable = ComponentInstance<typeof VqDataTableImpl> & { reload: () => Promise<void> };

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
