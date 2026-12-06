import { VTextarea } from "vuetify/components";
import { defineVqField } from "../defineVqField";
import type { ComponentInstance } from "../../../types/component";

const VqTextareaImpl = defineVqField("VqTextarea", VTextarea);

/**
 * A `v-textarea` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VTextarea prop, event and slot.
 */
export const VqTextarea = VqTextareaImpl as typeof VqTextareaImpl & typeof VTextarea;
/** The instance a template ref to `VqTextarea` holds. */
export type VqTextarea = ComponentInstance<typeof VqTextareaImpl>;
