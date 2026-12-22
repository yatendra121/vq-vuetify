import { VRadioGroup } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-radio-group` bound to the form field `name`: put `v-radio` components in it, each
 * with its `value`. Shows the field's value and its validation error. Takes every
 * VRadioGroup prop, event and slot, such as `inline`.
 */
export const VqRadioGroup: VqFieldComponent<typeof VRadioGroup> = defineVqField(
    "VqRadioGroup",
    VRadioGroup
);
/** The instance a template ref to `VqRadioGroup` holds. */
export type VqRadioGroup = VqFieldInstance<typeof VRadioGroup>;
