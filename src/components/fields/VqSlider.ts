import { VSlider } from "vuetify/components";
import { defineVqField, numberAttr } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-slider` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VSlider prop, event and slot, such as `min`, `max`, `step`
 * and `thumb-label`. It starts at `min` (else 0) when the form has no value for it, as
 * Vuetify shows it, so an untouched slider is submitted too.
 */
export const VqSlider: VqFieldComponent<typeof VSlider> = /* @__PURE__ */ defineVqField(
    "VqSlider",
    VSlider,
    {
        emptyValue: (attrs) => numberAttr(attrs, "min", 0)
    }
);
/** The instance a template ref to `VqSlider` holds. */
export type VqSlider = VqFieldInstance;
