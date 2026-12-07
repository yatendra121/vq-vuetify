import { VFileInput } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqFileInputImpl = /* @__PURE__ */ defineVqField("VqFileInput", VFileInput);

/**
 * A `v-file-input` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VFileInput prop, event and slot.
 */
export const VqFileInput = VqFileInputImpl as unknown as VqFieldComponent<
    typeof VqFileInputImpl,
    typeof VFileInput
>;
/** The instance a template ref to `VqFileInput` holds. */
export type VqFileInput = ComponentInstance<typeof VqFileInputImpl>;
