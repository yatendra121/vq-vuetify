import { VRangeSlider } from "vuetify/components";
import { defineVqField, numberAttr } from "./defineVqField";
import type { VqFieldComponent, VqFieldInstance } from "../../composables/useVqField";

/**
 * A `v-range-slider` bound to the form field `name`: it stores a `[start, end]` pair and
 * shows the field's validation error. Takes every VRangeSlider prop, event and slot, such
 * as `min`, `max`, `step` and `strict`. It starts at `[min, max]` when the form has no
 * value for it, so an untouched range is submitted as the full range.
 */
export const VqRangeSlider: VqFieldComponent<typeof VRangeSlider> = defineVqField(
    "VqRangeSlider",
    VRangeSlider,
    {
        emptyValue: (attrs) => [numberAttr(attrs, "min", 0), numberAttr(attrs, "max", 100)]
    }
);
/** The instance a template ref to `VqRangeSlider` holds. */
export type VqRangeSlider = VqFieldInstance<typeof VRangeSlider>;
