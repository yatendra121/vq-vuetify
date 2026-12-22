import { VTextField } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-text-field` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VTextField prop, event and slot.
 */
export const VqTextField: VqFieldComponent<typeof VTextField> = defineVqField(
    "VqTextField",
    VTextField
);
/** The instance a template ref to `VqTextField` holds. */
export type VqTextField = VqFieldInstance<typeof VTextField>;
