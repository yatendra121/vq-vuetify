import { defineComponent, inject, provide, toRef } from "vue";
import { rowNumberKey } from "../../composables/context";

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
export type VqSerialNo = InstanceType<typeof VqSerialNo>;
