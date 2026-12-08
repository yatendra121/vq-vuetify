import { VCheckbox } from "vuetify/components";
import { defineVqField, toggleEmptyValue } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqCheckboxImpl = /* @__PURE__ */ defineVqField("VqCheckbox", VCheckbox, {
    emptyValue: toggleEmptyValue
});

/**
 * A `v-checkbox` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VCheckbox prop, event and slot. On its own it starts as
 * `false` (or its `false-value`) when the form has no value for it.
 */
export const VqCheckbox = VqCheckboxImpl as unknown as VqFieldComponent<
    typeof VqCheckboxImpl,
    typeof VCheckbox
>;
/** The instance a template ref to `VqCheckbox` holds. */
export type VqCheckbox = ComponentInstance<typeof VqCheckboxImpl>;
