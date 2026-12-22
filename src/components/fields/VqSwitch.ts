import { VSwitch } from "vuetify/components";
import { defineVqField, toggleEmptyValue } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-switch` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VSwitch prop, event and slot. On its own it starts as
 * `false` (or its `false-value`) when the form has no value for it, like `VqCheckbox`.
 */
export const VqSwitch: VqFieldComponent<typeof VSwitch> = /* @__PURE__ */ defineVqField(
    "VqSwitch",
    VSwitch,
    {
        emptyValue: toggleEmptyValue
    }
);
/** The instance a template ref to `VqSwitch` holds. */
export type VqSwitch = VqFieldInstance;
