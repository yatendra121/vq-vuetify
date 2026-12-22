import { computed, defineComponent, type ExtractPublicPropTypes, type PropType } from "vue";
import { useDate } from "vuetify";
import { VDateInput } from "vuetify/components";
import {
    useMenuFocus,
    useVqField,
    vqFieldEmits,
    vqFieldProps,
    type VqFieldComponent,
    type VqFieldInstance,
    type VqFieldProps
} from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { formatDate, parseDate, type DateValue } from "../../utils/date";

type Value = DateValue | DateValue[] | null | undefined;

const datePickerProps = {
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
};
type VqDatePickerProps = VqFieldProps & ExtractPublicPropTypes<typeof datePickerProps>;

/**
 * A `v-date-input` (a text field with a date picker menu) bound to the form field `name`,
 * showing its validation error. Takes every VDateInput prop, event and slot: text field
 * props such as `label` and `variant`, and picker props such as `min` and `max`.
 */
export const VqDatePicker = defineComponent({
    name: "VqDatePicker",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: { ...vqFieldProps, ...datePickerProps },
    emits: vqFieldEmits,
    setup(ownProps, { attrs, slots, expose }) {
        const { props, defaults } = useVqDefaults(ownProps);
        const field = useVqField<Value>(props, attrs);
        expose(field.exposed);
        const value = field.value;
        const { onTextFocused, menuProps } = useMenuFocus(field.onFocused, defaults, attrs);

        // VDateInput works with the dates of Vuetify's date adapter: Date objects, or those of
        // the date library the app set. A stored calendar day becomes local midnight.
        const adapter = useDate();
        const dates = computed(() => {
            const current = value.value;
            if (!current) return [];
            const list = Array.isArray(current) ? current : [current];
            return list
                .map(parseDate)
                .filter((date) => !!date)
                .map((date) => adapter.date(date));
        });
        const inputValue = computed(() =>
            props.multiple ? dates.value : (dates.value[0] ?? null)
        );

        const toStoredDate = (val: unknown) => {
            const date = adapter.toJsDate(val);
            return props.dateOnly ? formatDate(date) : date;
        };

        const updateValue = (val: unknown) =>
            field.update(
                // Cleared: `null`, as Vuetify's inputs store. JSON leaves `undefined` out, so
                // an update would keep the old date on the server.
                val == null ? null : Array.isArray(val) ? val.map(toStoredDate) : toStoredDate(val)
            );

        return () => (
            <VDateInput
                {...defaults.value}
                multiple={props.multiple}
                modelValue={inputValue.value}
                onUpdate:modelValue={updateValue}
                onUpdate:focused={onTextFocused}
                errorMessages={field.errorMessages()}
                v-slots={slots}
                {...field.inputAttrs()}
                menuProps={menuProps()}
            />
        );
    }
}) as unknown as VqFieldComponent<typeof VDateInput, VqDatePickerProps>;
/** The instance a template ref to `VqDatePicker` holds. */
export type VqDatePicker = VqFieldInstance<typeof VDateInput, VqDatePickerProps>;
