import { VTextarea } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-textarea` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VTextarea prop, event and slot.
 */
export const VqTextarea: VqFieldComponent<typeof VTextarea> = defineVqField(
    "VqTextarea",
    VTextarea
);
/** The instance a template ref to `VqTextarea` holds. */
export type VqTextarea = VqFieldInstance<typeof VTextarea>;
