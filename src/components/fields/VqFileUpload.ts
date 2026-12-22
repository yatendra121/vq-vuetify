import { VFileUpload } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-file-upload` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VFileUpload prop, event and slot.
 */
export const VqFileUpload: VqFieldComponent<typeof VFileUpload> = defineVqField(
    "VqFileUpload",
    VFileUpload
);
/** The instance a template ref to `VqFileUpload` holds. */
export type VqFileUpload = VqFieldInstance<typeof VFileUpload>;
