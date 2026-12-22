import { defineComponent } from "vue";
import { VColorInput } from "vuetify/components";
import {
    useMenuFocus,
    useVqField,
    vqFieldEmits,
    vqFieldProps,
    type VqFieldComponent,
    type VqFieldInstance
} from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";

type Value = string | Record<string, unknown> | null | undefined;

/**
 * A `v-color-input` (a text field with a color picker menu) bound to the form field
 * `name`, showing its validation error. Takes every VColorInput prop, event and slot:
 * text field props such as `label`, and picker props such as `mode` and `swatches`.
 */
export const VqColorPicker = defineComponent({
    name: "VqColorPicker",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: vqFieldProps,
    emits: vqFieldEmits,
    setup(ownProps, { attrs, slots }) {
        const { props, defaults } = useVqDefaults(ownProps, "VqColorPicker");
        const field = useVqField<Value>(props, attrs);
        const { onTextFocused, menuProps } = useMenuFocus(field.onFocused, () => ({
            ...defaults.value,
            ...attrs
        }));

        return () => (
            <VColorInput
                {...defaults.value}
                modelValue={field.value.value}
                onUpdate:modelValue={field.update}
                onUpdate:focused={onTextFocused}
                errorMessages={field.errorMessages()}
                v-slots={slots}
                {...field.inputAttrs()}
                menuProps={menuProps()}
            />
        );
    }
}) as unknown as VqFieldComponent<typeof VColorInput>;
/** The instance a template ref to `VqColorPicker` holds. */
export type VqColorPicker = VqFieldInstance;
