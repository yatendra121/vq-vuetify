import { VCheckbox } from "vuetify/components";
import { defineVqField } from "../defineVqField";
import type { ComponentInstance } from "../../../types/component";

const VqCheckboxImpl = defineVqField("VqCheckbox", VCheckbox);

/**
 * A `v-checkbox` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VCheckbox prop, event and slot.
 */
export const VqCheckbox = VqCheckboxImpl as typeof VqCheckboxImpl & typeof VCheckbox;
/** The instance a template ref to `VqCheckbox` holds. */
export type VqCheckbox = ComponentInstance<typeof VqCheckboxImpl>;
