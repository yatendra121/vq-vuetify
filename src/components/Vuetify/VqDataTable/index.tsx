import {
    computed,
    defineComponent,
    readonly,
    toRef,
    toRaw,
    reactive,
    toRefs,
    PropType,
    watch,
    onBeforeUnmount
} from "vue";

import { VDataTableServer } from "vuetify/components";
import type { DataTableHeader } from "vuetify";
import { useListRepository } from "../../../composables/list";
import { useListFilter } from "../../../composables/list/filter";
import { isAbortError, useListFetch } from "../../../composables/list/fetch";
import { provideTableListId } from "../../../composables/context";
import type { ComponentInstance, HttpMethod, TemplateComponent } from "../../../types/component";

type TValue = unknown;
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
    props: {
        /**
         * Identifies the table. A `VqTableFilter` with the same `id` filters it, and
         * the row helpers (`updateItemValue`, `deleteItemValue`) take it as their first argument.
         */
        id: {
            type: String as PropType<string>,
            required: true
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
            default: () => "GET"
        },
        /** Page shown first; later changes move the table to that page. */
        page: {
            type: Number as PropType<number>,
            default: () => 1
        },
        /** Rows per page. */
        itemsPerPage: {
            type: Number as PropType<number>,
            default: () => 10
        },
        /** Initial sort, e.g. `[{ key: "name", order: "asc" }]`; the user can change it from the column headers. */
        sortBy: {
            type: Array as PropType<SortByValue[]>,
            default: () => []
        },
        /** Delay in ms before a filter change refetches. */
        filterDebounce: {
            type: Number as PropType<number>,
            default: () => 0
        }
    },
    emits: {
        /** A request failed. Superseded (aborted) requests don't emit. */
        error: (_error: unknown) => true
    },
    setup(props, { attrs, slots, emit }) {
        const filterId = computed(() => {
            return `${props.id}_filter`;
        });

        const defaultOptions = reactive({
            page: props.page,
            itemsPerPage: props.itemsPerPage,
            sortBy: props.sortBy
        });

        provideTableListId(readonly(toRef(props, "id")));

        //Collect global values of list based on filter id
        const { removeList, collectListValues } = useListRepository(filterId.value);
        const { items, loading, totalItems } = toRefs(collectListValues<TValue>());
        const { fetchPage } = useListFetch(loading);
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
            onReload: () => loadItems(defaultOptions),
            onReset: reloadFromFirstPage,
            debounce: () => props.filterDebounce
        });

        const loadItems = (options: TableOptions) => {
            fetchPage(
                props.action,
                {
                    ...toRaw(formFilterData.value ?? {}),
                    page: options.page,
                    itemsPerPage: options.itemsPerPage,
                    sortBy: options.sortBy.map((item) => ({ [item.key]: item.order }))
                },
                props.method
            )
                .then(({ items: rows, total }) => {
                    items.value = rows;
                    totalItems.value = total;
                })
                .catch((e) => {
                    if (isAbortError(e)) return;
                    console.error(e);
                    emit("error", e);
                });
        };

        return () => (
            <>
                <VDataTableServer
                    loading={loading.value ? "primary" : false}
                    page={defaultOptions.page}
                    itemsPerPage={defaultOptions.itemsPerPage}
                    sortBy={defaultOptions.sortBy}
                    items={items.value}
                    itemsLength={totalItems.value}
                    onUpdate:options={loadItems}
                    onUpdate:page={(val: number) => (defaultOptions.page = val)}
                    onUpdate:itemsPerPage={(val: number) => (defaultOptions.itemsPerPage = val)}
                    onUpdate:sortBy={(val: SortByValue[]) => (defaultOptions.sortBy = val)}
                    v-slots={slots}
                    {...attrs}
                ></VDataTableServer>
            </>
        );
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
/** The instance a template ref to `VqDataTable` holds. */
export type VqDataTable = ComponentInstance<typeof VqDataTableImpl>;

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

/**
 * Prepends the `#` column that `VqSerialNo` renders. Each header is a Vuetify
 * `DataTableHeader`, so its options (`title`, `key`, `align`, `sortable`, ...) are
 * suggested and checked.
 *
 * @example
 * const headers = collectVqHeaders([{ title: "Name", key: "name", align: "start" }]);
 */
// A constraint rather than a parameter type: it suggests and checks the header
// options, but still lets headers carry extra keys of the app's own.
export function collectVqHeaders<T extends DataTableHeader[]>(headers: T) {
    return [
        {
            title: "#",
            sortable: false
        },
        ...headers
    ];
}

/** A `<td>` with the row's serial number, for the column `collectVqHeaders` adds. */
export const VqSerialNo = defineComponent({
    name: "VqSerialNo",
    props: {
        /** The number to show. */
        index: {
            type: Number as PropType<number>,
            required: true
        }
    },
    setup(props) {
        return () => (
            <>
                <td>{props.index}</td>
            </>
        );
    }
});

/** The instance a template ref to `VqSerialNo` holds. */
export type VqSerialNo = ComponentInstance<typeof VqSerialNo>;
