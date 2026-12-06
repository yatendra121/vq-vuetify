import { computed, defineComponent, toRef } from "vue";
import { VColorPicker } from "vuetify/components";
import type { ComponentInstance } from "../../../types/component";
import { useVqField } from "../../../composables/field";
import { pickerFieldProps, usePickerField } from "../pickerField";

type Value = string | Record<string, unknown> | null | undefined;

const VqColorPickerImpl = defineComponent({
    name: "VqColorPicker",
    // Attrs are placed by hand; the picker's aren't read until its menu first opens.
    inheritAttrs: false,
    props: pickerFieldProps,
    setup(props, { attrs, slots }) {
        const { value, errorMessage } = useVqField<Value>(toRef(props, "name"));

        const { render } = usePickerField(props, attrs);

        // Non-string values ({ r, g, b }) would otherwise show as [object Object].
        const displayValue = computed(() =>
            value.value && typeof value.value === "object"
                ? JSON.stringify(value.value)
                : value.value
        );

        return () =>
            render(displayValue.value, errorMessage.value, (pickerAttrs) => (
                <VColorPicker v-model={value.value} v-slots={slots} {...pickerAttrs}></VColorPicker>
            ));
    }
});

/**
 * A read-only text field that opens a `VColorPicker` in a menu (or a dialog with `type`) and
 * binds the picked color to the form field `name`, showing its validation error.
 * Other attrs, events and slots go to the VColorPicker; `fieldProps` goes to the text field.
 */
export const VqColorPicker = VqColorPickerImpl as typeof VqColorPickerImpl & typeof VColorPicker;
/** The instance a template ref to `VqColorPicker` holds. */
export type VqColorPicker = ComponentInstance<typeof VqColorPickerImpl>;
