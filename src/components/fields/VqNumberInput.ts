import { VNumberInput } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqNumberInputImpl = /* @__PURE__ */ defineVqField("VqNumberInput", VNumberInput);

/**
 * A `v-number-input` bound to the form field `name`: it stores a number, or `null` when
 * the field is cleared. Shows the field's validation error. Takes every VNumberInput prop,
 * event and slot, such as `min`, `max`, `step` and `precision`.
 */
export const VqNumberInput = VqNumberInputImpl as unknown as VqFieldComponent<
    typeof VqNumberInputImpl,
    typeof VNumberInput
>;
/** The instance a template ref to `VqNumberInput` holds. */
export type VqNumberInput = ComponentInstance<typeof VqNumberInputImpl>;
