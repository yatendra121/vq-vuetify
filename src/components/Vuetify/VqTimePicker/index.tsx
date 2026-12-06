import { defineComponent, toRef } from "vue";
import { VTimePicker } from "vuetify/components";
import type { ComponentInstance } from "../../../types/component";
import { useVqField } from "../../../composables/field";
import { pickerFieldProps, usePickerField } from "../pickerField";
import { useVqLocale } from "../../../config/locale";

const VqTimePickerImpl = defineComponent({
    name: "VqTimePicker",
    // Attrs are placed by hand; the picker's aren't read until its menu first opens.
    inheritAttrs: false,
    props: pickerFieldProps,
    setup(props, { attrs, slots }) {
        const { value, errorMessage } = useVqField<string | undefined>(toRef(props, "name"));
        const locale = useVqLocale();

        const { render } = usePickerField(props, attrs);

        return () =>
            render(value.value, errorMessage.value, (pickerAttrs) => (
                <VTimePicker
                    title={locale.selectTime}
                    format="24hr"
                    v-model={value.value}
                    v-slots={slots}
                    {...pickerAttrs}
                ></VTimePicker>
            ));
    }
});

/**
 * A read-only text field that opens a `VTimePicker` in a menu (or a dialog with `type`) and
 * binds the picked time to the form field `name`, showing its validation error.
 * Other attrs, events and slots go to the VTimePicker; `fieldProps` goes to the text field.
 */
export const VqTimePicker = VqTimePickerImpl as typeof VqTimePickerImpl & typeof VTimePicker;
/** The instance a template ref to `VqTimePicker` holds. */
export type VqTimePicker = ComponentInstance<typeof VqTimePickerImpl>;
