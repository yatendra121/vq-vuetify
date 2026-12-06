import { defineComponent, type PropType } from "vue";
import type { DataTableHeader } from "vuetify";
import type { ComponentInstance } from "../../types";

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
        return () => <td>{props.index}</td>;
    }
});

/** The instance a template ref to `VqSerialNo` holds. */
export type VqSerialNo = ComponentInstance<typeof VqSerialNo>;
