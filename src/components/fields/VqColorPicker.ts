import { VColorInput } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqColorPickerImpl = /* @__PURE__ */ defineVqField("VqColorPicker", VColorInput);

/**
 * A `v-color-input` (a text field with a color picker menu) bound to the form field
 * `name`, showing its validation error. Takes every VColorInput prop, event and slot:
 * text field props such as `label`, and picker props such as `mode` and `swatches`.
 */
export const VqColorPicker = VqColorPickerImpl as unknown as VqFieldComponent<
    typeof VqColorPickerImpl,
    typeof VColorInput
>;
/** The instance a template ref to `VqColorPicker` holds. */
export type VqColorPicker = ComponentInstance<typeof VqColorPickerImpl>;
