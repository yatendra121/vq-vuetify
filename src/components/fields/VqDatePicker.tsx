import { computed, defineComponent, PropType, toRef } from "vue";
import { VDatePicker } from "vuetify/components";
import type { ComponentInstance } from "../../types";
import { useVqField } from "../../composables/useVqField";
import { pickerFieldProps, usePickerField } from "./pickerField";
import { formatDate, parseDate, type DateValue } from "../../utils/date";

type Value = DateValue | DateValue[] | undefined;

const VqDatePickerImpl = defineComponent({
    name: "VqDatePicker",
    // Attrs are placed by hand; the picker's aren't read until its menu first opens.
    inheritAttrs: false,
    props: {
        ...pickerFieldProps,
        /** Pick several dates (`true`), a range (`"range"`), or up to that many dates (a number). */
        multiple: {
            type: [Boolean, String, Number] as PropType<boolean | "range" | number | string>,
            default: false
        },
        /**
         * Store `YYYY-MM-DD` strings, the same in every time zone. Set it to `false` to store
         * Date objects at local midnight instead, which JSON turns into the previous day
         * anywhere east of Greenwich.
         */
        dateOnly: {
            type: Boolean,
            default: true
        }
    },
    setup(props, { attrs, slots }) {
        const { value, errorMessage } = useVqField<Value>(toRef(props, "name"));

        const dates = computed(() => {
            const current = value.value;
            if (!current) return [];
            const list = Array.isArray(current) ? current : [current];
            return list.map(parseDate).filter((date): date is Date => !!date);
        });

        const pickerValue = computed(() => (props.multiple ? dates.value : dates.value[0]));
        const displayValue = computed(() => dates.value.map(formatDate).join(", ") || undefined);

        const { open: modal, render } = usePickerField(props, attrs);

        const toStoredDate = (val: DateValue) =>
            props.dateOnly && val instanceof Date ? formatDate(val) : val;

        const updateValue = (val: Value) => {
            if (val === undefined) value.value = val;
            else value.value = Array.isArray(val) ? val.map(toStoredDate) : toStoredDate(val);
            if (!props.multiple) modal.value = false;
        };

        return () =>
            render(displayValue.value, errorMessage.value, (pickerAttrs) => (
                <VDatePicker
                    multiple={props.multiple}
                    modelValue={pickerValue.value}
                    onUpdate:modelValue={updateValue}
                    v-slots={slots}
                    {...pickerAttrs}
                ></VDatePicker>
            ));
    }
});

/**
 * A read-only text field that opens a `VDatePicker` in a menu (or a dialog with `type`) and
 * binds the picked date to the form field `name`, showing its validation error.
 * Other attrs, events and slots go to the VDatePicker; `fieldProps` goes to the text field.
 */
export const VqDatePicker = VqDatePickerImpl as typeof VqDatePickerImpl & typeof VDatePicker;
/** The instance a template ref to `VqDatePicker` holds. */
export type VqDatePicker = ComponentInstance<typeof VqDatePickerImpl>;
