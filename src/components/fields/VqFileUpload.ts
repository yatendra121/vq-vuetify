import { VFileUpload } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqFileUploadImpl = /* @__PURE__ */ defineVqField("VqFileUpload", VFileUpload);

/**
 * A `v-file-upload` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VFileUpload prop, event and slot.
 */
export const VqFileUpload = VqFileUploadImpl as unknown as VqFieldComponent<
    typeof VqFileUploadImpl,
    typeof VFileUpload
>;
/** The instance a template ref to `VqFileUpload` holds. */
export type VqFileUpload = ComponentInstance<typeof VqFileUploadImpl>;
