import { defineComponent, reactive, ref, watch, type PropType, type VNodeChild } from "vue";

import { VDataTableServer } from "vuetify/components";
import type { ComponentSlots, DataTableHeader, DataTableSortItem } from "vuetify";
import type { VDataTableSlots } from "vuetify/types";
import { listProps, useList } from "../../composables/useList";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { useVqText } from "../../config/locale";
import { NumberedRow } from "./VqSerialNo";
import { renderLoadError, type VqLoadErrorSlotProps } from "../loadError";
import type { EmitsOf, OwnComponent, TemplateComponent, VSlots } from "../../types";

const SERIAL_KEY = "__vqSerialNo";
const SERIAL_HEADER: DataTableHeader<unknown> = {
    title: "#",
    key: SERIAL_KEY,
    sortable: false
};

const dataTableProps = {
    /** Page shown first; later changes move the table to that page. */
    page: {
        type: [Number, String] as PropType<number | string>,
        default: 1
    },
    /** Rows per page. */
    itemsPerPage: {
        type: [Number, String] as PropType<number | string>,
        default: 10
    },
    /** Initial sort, e.g. `[{ key: "name", order: "asc" }]`; the user can change it from the column headers. */
    sortBy: {
        type: Array as PropType<readonly DataTableSortItem[]>,
        default: () => []
    },
    /**
     * Adds a first `#` column numbering the rows across pages (11, 12, ... on page 2
     * of 10). Needs `headers`. With an `item` slot, start its row with a `VqSerialNo`.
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
        type: String,
        default: undefined
    },
    /** The selected rows' `item-value`s, for `v-model` with `show-select`. */
    modelValue: {
        type: Array as PropType<unknown[]>,
        default: undefined
    }
};

interface DataTableEvents {
    /** A request failed. Superseded (aborted) requests don't emit. Logged to the console when nothing listens. */
    onError?: (error: unknown) => any;
    /** The table moved to another page, for `v-model:page`: the user did, or its rows changed. */
    "onUpdate:page"?: (page: number) => any;
    /** The selection changed. */
    // `any[]`: the values are whatever `item-value` picks, which nothing here can check,
    // and `v-model` must still bind them to the app's own array, such as `number[]`.
    "onUpdate:modelValue"?: (value: any[]) => any;
}
const dataTableEmits: EmitsOf<DataTableEvents> = {
    error: () => true,
    "update:page": () => true,
    "update:modelValue": () => true
};

interface DataTableExposed {
    /** Fetches the current page again. */
    reload: () => Promise<void>;
}

const VqDataTableImpl = defineComponent({
    name: "VqDataTable",
    // Attrs are spread by hand, so `headers` can be extended with the serial column.
    inheritAttrs: false,
    props: { ...listProps, ...dataTableProps },
    emits: dataTableEmits,
    setup(ownProps, { attrs, slots, emit, expose }) {
        const { props, defaults, given, nested } = useVqDefaults(ownProps);
        // A `null` prop (`:sort-by="null"`) gets no default from Vue; it means the default here.
        const pageProp = () => Number(props.page ?? 1);
        const itemsPerPageProp = () => Number(props.itemsPerPage ?? 10);
        const sortByProp = () => props.sortBy ?? [];

        const defaultOptions = reactive({
            page: pageProp(),
            itemsPerPage: itemsPerPageProp(),
            sortBy: sortByProp()
        });

        const text = useVqText();

        // At once, not with the other watchers: whatever the order of the props, a page set
        // together with a filter, `params` or page size change yields to page 1.
        watch(pageProp, (val) => (defaultOptions.page = val), { flush: "sync" });
        // Every move the parent didn't ask for, so its `v-model:page` stays right.
        const goToPage = (val: number) => {
            if (val === defaultOptions.page) return;
            defaultOptions.page = val;
            emit("update:page", val);
        };
        // Another page size makes the current page mean other rows: start from the first.
        const setItemsPerPage = (val: number) => {
            if (val === defaultOptions.itemsPerPage) return;
            defaultOptions.itemsPerPage = val;
            goToPage(1);
        };
        watch(itemsPerPageProp, setItemsPerPage);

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

        const { items, total, loading, error, fetchRows, selected, select, load, reload } = useList(
            {
                props,
                itemValue: () => given("VDataTableServer", "itemValue"),
                selection: () => props.modelValue,
                onSelect: (value) => emit("update:modelValue", value),
                load: async () => {
                    const { page, itemsPerPage, sortBy } = defaultOptions;
                    await fetchRows(
                        {
                            page,
                            itemsPerPage,
                            // As Vuetify reads them: ascending without an `order`.
                            sortBy: sortBy
                                .filter(({ order }) => order !== false)
                                .map(({ key, order }) => ({
                                    [key]: order === "desc" ? "desc" : "asc"
                                }))
                        },
                        (res) => {
                            items.value = res.items;
                            total.value = res.total ?? res.items.length;
                            // itemsPerPage is -1 when one page shows every row.
                            rowsBefore.value = (page - 1) * Math.max(itemsPerPage, 0);
                        }
                    );
                },
                toFirstPage: () => goToPage(1),
                onError: (e) => {
                    // Rows of another page or filter would pass for the requested ones.
                    items.value = [];
                    emit("error", e);
                }
            }
        );
        // From the start: rendered on a server, or before the first request goes out on mount,
        // the table would say "No data available".
        loading.value = true;
        expose({ reload });

        // How many rows come before those on screen, which stay while another page loads.
        const rowsBefore = ref(0);
        const serialNumber = ({ index }: { index: number }) => rowsBefore.value + index + 1;
        const serialSlot = { [`item.${SERIAL_KEY}`]: serialNumber };

        return () => {
            const headers = attrs.headers as DataTableHeader<unknown>[] | undefined;
            const serial = props.serialNo && headers;
            const { error: errorSlot, item: itemSlot, ...tableSlots } = slots;
            const rowSlot = itemSlot && {
                item: (row: { index: number }) => (
                    <NumberedRow
                        number={serialNumber(row)}
                        v-slots={{ default: () => itemSlot(row) }}
                    />
                )
            };
            // VDataTableServer shows `no-data` when there are no rows and nothing loading.
            const errorSlots = error.value
                ? {
                      "no-data": () =>
                          renderLoadError(text, errorSlot, error.value, reload, nested("VBtn"))
                  }
                : {};
            return (
                <VDataTableServer
                    loading={loading.value ? (props.loadingColor ?? "primary") : false}
                    page={defaultOptions.page}
                    itemsPerPage={defaultOptions.itemsPerPage}
                    sortBy={defaultOptions.sortBy}
                    items={items.value}
                    itemsLength={total.value}
                    onUpdate:page={goToPage}
                    onUpdate:itemsPerPage={setItemsPerPage}
                    onUpdate:sortBy={(val: readonly DataTableSortItem[]) =>
                        (defaultOptions.sortBy = val)
                    }
                    modelValue={selected.value}
                    onUpdate:modelValue={select}
                    v-slots={{
                        ...(serial && serialSlot),
                        ...rowSlot,
                        ...tableSlots,
                        ...errorSlots
                    }}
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
}) as OwnComponent<typeof listProps & typeof dataTableProps, DataTableEvents, DataTableExposed>;

type VDataTableServerProps = InstanceType<typeof VDataTableServer>["$props"];

/** VDataTableServer for rows of type `TItem`. Its props are only those the row type is in. */
type TypedVDataTableServer<TItem> = InstanceType<
    typeof VDataTableServer<readonly TItem[], unknown>
>;

type VqDataTableSlots<TItem> = ComponentSlots<VDataTableSlots<TItem>> & {
    /** Replaces the message and retry button shown when a page fails to load. */
    error?: (props: VqLoadErrorSlotProps) => VNodeChild;
};

// The props that take a function of a row.
type RowCallbackProps = "itemValue" | "itemSelectable" | "rowProps" | "cellProps";

/**
 * VqDataTable's template type, with rows of type `TItem` in VDataTableServer's slots and in
 * the props that take a function of a row, such as `item-value`.
 */
export type VqDataTableComponent<TItem = any> = typeof VqDataTableImpl &
    TemplateComponent<
        Omit<
            VDataTableServerProps,
            "items" | "itemsLength" | "modelValue" | "v-slots" | RowCallbackProps
        > &
            Pick<TypedVDataTableServer<TItem>["$props"], RowCallbackProps> &
            InstanceType<typeof VqDataTableImpl>["$props"] &
            VSlots<VqDataTableSlots<TItem>>,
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
export type VqDataTable = InstanceType<typeof VqDataTable>;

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
