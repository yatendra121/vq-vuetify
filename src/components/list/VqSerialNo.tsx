import { defineComponent } from "vue";
import type { DataTableHeader } from "vuetify";
import type { ComponentInstance, OwnComponent } from "../../types";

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
    return [{ title: "#", sortable: false }, ...headers];
}

const serialNoProps = {
    /**
     * The number to show: `index + 1` in an `item` slot, whose `index` starts at 0 on every
     * page. To number across pages, use the table's `serial-no` instead.
     */
    index: {
        type: Number,
        required: true as const
    }
};

/** A `<td>` with the row's serial number, for the column `collectVqHeaders` adds. */
export const VqSerialNo = defineComponent({
    name: "VqSerialNo",
    props: serialNoProps,
    setup(props) {
        return () => <td>{props.index}</td>;
    }
}) as OwnComponent<typeof serialNoProps>;

/** The instance a template ref to `VqSerialNo` holds. */
export type VqSerialNo = ComponentInstance<typeof VqSerialNo>;
