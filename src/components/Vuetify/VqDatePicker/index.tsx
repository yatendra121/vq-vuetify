import { computed, defineComponent, PropType, ref, toRef } from "vue";
import { VDatePicker, VDialog, VMenu, VTextField } from "vuetify/components";
import type { ComponentInstance } from "../../../types/component";
import { openPickerOnKeydown, splitPickerAttrs, useVqField } from "../../../composables/field";

type DateValue = string | Date;
type Value = DateValue | DateValue[] | undefined;

// `2024-01-15`, or a date serialized at UTC midnight such as Laravel's
// `2024-01-15T00:00:00.000000Z`.
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00))?$/;

// Both forms are UTC midnight to `new Date()`, which is the previous day anywhere
// west of Greenwich. A calendar day has to stay on that day.
const parseDate = (value: DateValue): Date | undefined => {
    const dateOnly = typeof value === "string" ? CALENDAR_DAY.exec(value) : null;
    const date = dateOnly
        ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
        : new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

// Built from the numeric getters: toLocaleString would produce non-Latin digits
// or non-Gregorian years under some locales.
const formatDate = (date: Date) => {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
};

const VqDatePickerImpl = defineComponent({
    name: "VqDatePicker",
    // Attrs are placed by hand; the picker's aren't read until its menu first opens.
    inheritAttrs: false,
    props: {
        /** Path of the field in the enclosing form's values, e.g. `email` or `address.city`. */
        name: {
            type: String,
            required: true
        },
        /** Pick several dates (`true`), a range (`"range"`), or up to that many dates (a number). */
        multiple: {
            type: [Boolean, String, Number] as PropType<boolean | "range" | number | string>,
            default: false
        },
        /** Label of the text field. */
        label: {
            type: String,
            default: ""
        },
        /** Open the picker in a dialog instead of a menu. */
        type: {
            type: Boolean,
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
        },
        /** Props for the text field; other attrs go to the VDatePicker. */
        fieldProps: {
            type: Object as PropType<ComponentInstance<typeof VTextField>["$props"]>,
            default: undefined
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

        const modal = ref(false);
        const onKeydown = openPickerOnKeydown(() => (modal.value = true));

        const toStoredDate = (val: DateValue) =>
            props.dateOnly && val instanceof Date ? formatDate(val) : val;

        const updateValue = (val: Value) => {
            if (val === undefined) value.value = val;
            else value.value = Array.isArray(val) ? val.map(toStoredDate) : toStoredDate(val);
            if (!props.multiple) modal.value = false;
        };

        return () => {
            const ViewComponent = props.type ? VDialog : VMenu;
            const { fieldAttrs, pickerAttrs } = splitPickerAttrs(attrs);
            return (
                <>
                    <VTextField
                        modelValue={displayValue.value}
                        error={!!errorMessage.value}
                        error-messages={errorMessage.value}
                        messages={errorMessage.value}
                        active={modal.value}
                        focused={modal.value}
                        label={props.label}
                        readonly
                        {...{ onKeydown }}
                        {...fieldAttrs}
                        {...props.fieldProps}
                    >
                        <ViewComponent
                            close-on-content-click={false}
                            v-model={modal.value}
                            activator="parent"
                            width="auto"
                        >
                            <VDatePicker
                                multiple={props.multiple}
                                modelValue={pickerValue.value}
                                onUpdate:modelValue={updateValue}
                                v-slots={slots}
                                {...pickerAttrs}
                            ></VDatePicker>
                        </ViewComponent>
                    </VTextField>
                </>
            );
        };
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
