import { VCombobox } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-combobox` bound to the form field `name`: the user picks from `items` or types a
 * value of their own. Shows the field's value and its validation error. Takes every
 * VCombobox prop, event and slot, such as `multiple` and `chips`.
 */
export const VqCombobox: VqFieldComponent<typeof VCombobox> = defineVqField(
    "VqCombobox",
    VCombobox
);
/** The instance a template ref to `VqCombobox` holds. */
export type VqCombobox = VqFieldInstance<typeof VCombobox>;
