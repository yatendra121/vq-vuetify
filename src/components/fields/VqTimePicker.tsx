import { computed, defineComponent } from "vue";
import { VTimeInput } from "vuetify/components";
import type { ComponentInstance, VqFieldComponent } from "../../types";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";

type Value = string | null | undefined;

/** A stored time (`9:30`, `09:30`, `09:30:00`) as `HH:mm:ss`; `null` for anything else. */
const parseTime = (value: Value) => {
    const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value ?? "");
    return match && `${match[1].padStart(2, "0")}:${match[2]}:${match[3] ?? "00"}`;
};

const VqTimePickerImpl = defineComponent({
    name: "VqTimePicker",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: vqFieldProps,
    emits: vqFieldEmits,
    setup(ownProps, { attrs, slots }) {
        const { props, defaults } = useVqDefaults(ownProps, "VqTimePicker");
        const field = useVqField<Value>(props, attrs);
        // VTimeInput's picker throws on a value that isn't a time.
        const time = computed(() => parseTime(field.value.value));

        // VTimeInput writes its text back when it loses focus, even if nobody edited it, such as
        // `09:30` for a database's `09:30:00`. That is no change, or a Tab through the form
        // would be one.
        const updateValue = (val: string | null) => {
            if (!val || !time.value?.startsWith(val)) field.update(val);
        };

        // The hour and minute are typed in the menu, so moving there isn't leaving the field:
        // with `validate-on="blur"` it would show "Required" while the user picks a time.
        let inText = false;
        let inMenu = false;
        const onTextFocused = (focused: boolean) => {
            inText = focused;
            field.onFocused(inText || inMenu);
        };
        const onMenuOpen = (open: boolean) => {
            inMenu = open;
            field.onFocused(inText || inMenu);
        };

        return () => (
            <VTimeInput
                {...defaults.value}
                modelValue={time.value}
                onUpdate:modelValue={updateValue}
                onUpdate:focused={onTextFocused}
                onUpdate:menu={onMenuOpen}
                errorMessages={field.errorMessages()}
                v-slots={slots}
                {...field.inputAttrs()}
            />
        );
    }
});

/**
 * A `v-time-input` (a text field with a time picker menu) bound to the form field `name`,
 * showing its validation error. Stores `HH:mm`, or `HH:mm:ss` with `use-seconds`, and `null`
 * once cleared. Takes every VTimeInput prop, event and slot: text field props such as
 * `label` and `variant`, and picker props such as `format`, `min` and `max`.
 */
export const VqTimePicker = VqTimePickerImpl as unknown as VqFieldComponent<
    typeof VqTimePickerImpl,
    typeof VTimeInput
>;
/** The instance a template ref to `VqTimePicker` holds. */
export type VqTimePicker = ComponentInstance<typeof VqTimePickerImpl>;
