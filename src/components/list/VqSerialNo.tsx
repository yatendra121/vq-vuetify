import { defineComponent, inject, provide, toRef } from "vue";
import type { DataTableHeader } from "vuetify";
import { rowNumberKey } from "../../composables/context";
import type { ComponentInstance } from "../../types";

/**
 * Prepends the `#` column that `VqSerialNo` renders, as the table's `serial-no` does. Each
 * header is a Vuetify `DataTableHeader`, so its options (`title`, `key`, `align`,
 * `sortable`, ...) are suggested and checked.
 *
 * @example
 * const headers = collectVqHeaders([{ title: "Name", key: "name", align: "start" }]);
 */
// A constraint rather than a parameter type: it suggests and checks the header
// options, but still lets headers carry extra keys of the app's own.
export function collectVqHeaders<T extends DataTableHeader[]>(headers: T) {
    return [{ title: "#", sortable: false }, ...headers];
}

/** Internal — a row of VqDataTable's `item` slot, which tells the VqSerialNo in it its number. */
export const NumberedRow = defineComponent({
    props: {
        number: {
            type: Number,
            required: true
        }
    },
    setup(props, { slots }) {
        provide(rowNumberKey, toRef(props, "number"));
        return () => slots.default?.();
    }
});

/**
 * A `<td>` with the row's number, counted across pages, for a row in `VqDataTable`'s `item`
 * slot. The table's `serial-no` adds its column.
 */
export const VqSerialNo = defineComponent({
    name: "VqSerialNo",
    setup() {
        // Vue warns when it isn't in such a row.
        const number = inject(rowNumberKey);
        return () => <td>{number?.value}</td>;
    }
});

/** The instance a template ref to `VqSerialNo` holds. */
export type VqSerialNo = ComponentInstance<typeof VqSerialNo>;
