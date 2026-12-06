import { computed, defineComponent, PropType, toRef } from "vue";
import { VDateInput } from "vuetify/components";
import type { ComponentInstance } from "../../types";
import { useVqField } from "../../composables/useVqField";
import { formatDate, parseDate, type DateValue } from "../../utils/date";

type Value = DateValue | DateValue[] | null | undefined;

const VqDatePickerImpl = defineComponent({
    name: "VqDatePicker",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: {
        /** Path of the field in the enclosing form's values, e.g. `birthday`. */
        name: {
            type: String,
            required: true
        },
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

        // VDateInput works with Date objects; a stored calendar day becomes local midnight.
        const dates = computed(() => {
            const current = value.value;
            if (!current) return [];
            const list = Array.isArray(current) ? current : [current];
            return list.map(parseDate).filter((date): date is Date => !!date);
        });
        const inputValue = computed(() => (props.multiple ? dates.value : (dates.value[0] ?? null)));

        const toStoredDate = (val: DateValue) =>
            props.dateOnly && val instanceof Date ? formatDate(val) : val;

        const updateValue = (val: Value) => {
            if (val == null) value.value = undefined;
            else value.value = Array.isArray(val) ? val.map(toStoredDate) : toStoredDate(val);
        };

        return () => (
            <VDateInput
                multiple={props.multiple}
                modelValue={inputValue.value}
                onUpdate:modelValue={updateValue}
                errorMessages={errorMessage.value}
                v-slots={slots}
                {...attrs}
            />
        );
    }
});

/**
 * A `v-date-input` (a text field with a date picker menu) bound to the form field `name`,
 * showing its validation error. Takes every VDateInput prop, event and slot: text field
 * props such as `label` and `variant`, and picker props such as `min` and `max`.
 */
export const VqDatePicker = VqDatePickerImpl as typeof VqDatePickerImpl & typeof VDateInput;
/** The instance a template ref to `VqDatePicker` holds. */
export type VqDatePicker = ComponentInstance<typeof VqDatePickerImpl>;
