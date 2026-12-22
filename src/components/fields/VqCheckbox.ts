import { VCheckbox } from "vuetify/components";
import { defineVqField, toggleEmptyValue } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-checkbox` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VCheckbox prop, event and slot. On its own it starts as
 * `false` (or its `false-value`) when the form has no value for it.
 */
export const VqCheckbox: VqFieldComponent<typeof VCheckbox> = defineVqField(
    "VqCheckbox",
    VCheckbox,
    {
        emptyValue: toggleEmptyValue
    }
);
/** The instance a template ref to `VqCheckbox` holds. */
export type VqCheckbox = VqFieldInstance<typeof VCheckbox>;
