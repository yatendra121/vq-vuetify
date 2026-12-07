import { VTextField } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqTextFieldImpl = /* @__PURE__ */ defineVqField("VqTextField", VTextField);

/**
 * A `v-text-field` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VTextField prop, event and slot.
 */
export const VqTextField = VqTextFieldImpl as unknown as VqFieldComponent<
    typeof VqTextFieldImpl,
    typeof VTextField
>;
/** The instance a template ref to `VqTextField` holds. */
export type VqTextField = ComponentInstance<typeof VqTextFieldImpl>;
