import { VCheckbox } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

// A lone checkbox starts unchecked, as its false-value, so an untouched one is submitted
// too. One of a group (`value` or `multiple`) adds to a list and has no such value.
const VqCheckboxImpl = /* @__PURE__ */ defineVqField("VqCheckbox", VCheckbox, {
    emptyValue: (attrs) =>
        attrs.value !== undefined || (attrs.multiple !== undefined && attrs.multiple !== false)
            ? undefined
            : (attrs.falseValue ?? attrs["false-value"] ?? false)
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
