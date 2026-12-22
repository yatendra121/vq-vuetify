import { VSlider } from "vuetify/components";
import { defineVqField, numberAttr } from "./defineVqField";
import type { VqFieldComponent } from "../../composables/useVqField";

/**
 * A `v-slider` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VSlider prop, event and slot, such as `min`, `max`, `step`
 * and `thumb-label`. It starts at `min` (else 0) when the form has no value for it, as
 * Vuetify shows it, so an untouched slider is submitted too.
 */
export const VqSlider: VqFieldComponent<typeof VSlider> = defineVqField("VqSlider", VSlider, {
    emptyValue: (attrs) => numberAttr(attrs, "min", 0),
    // VSlider doesn't connect its label to the thumb, which is what gets the focus.
    inputProps: (attrs) => ({ "aria-label": attrs.label })
});
/** The instance a template ref to `VqSlider` holds. */
export type VqSlider = InstanceType<typeof VqSlider>;
