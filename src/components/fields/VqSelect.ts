import { VSelect } from "vuetify/components";
import { defineVqField } from "./defineVqField";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqSelectImpl = /* @__PURE__ */ defineVqField("VqSelect", VSelect);

/**
 * A `v-select` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VSelect prop, event and slot, such as `items`,
 * `item-title`, `item-value` and `multiple`. For options loaded from the server, use
 * `VqAutocomplete` with `action`.
 */
export const VqSelect = VqSelectImpl as unknown as VqFieldComponent<
    typeof VqSelectImpl,
    typeof VSelect
>;
/** The instance a template ref to `VqSelect` holds. */
export type VqSelect = ComponentInstance<typeof VqSelectImpl>;
