import { VFileInput } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-file-input` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VFileInput prop, event and slot.
 */
export const VqFileInput: VqFieldComponent<typeof VFileInput> = defineVqField(
    "VqFileInput",
    VFileInput
);
/** The instance a template ref to `VqFileInput` holds. */
export type VqFileInput = VqFieldInstance<typeof VFileInput>;
