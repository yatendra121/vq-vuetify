import { defineComponent } from "vue";
import { VMessages, VOtpInput } from "vuetify/components";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance, VqFieldComponent } from "../../types";

const VqOtpInputImpl = defineComponent({
    name: "VqOtpInput",
    // Attrs go to the OTP input, not to the error messages beside it.
    inheritAttrs: false,
    props: vqFieldProps,
    emits: vqFieldEmits,
    setup(props, { attrs, slots }) {
        const field = useVqField<string | undefined>(props, attrs);
        const defaults = useVqDefaults("VqOtpInput", { baseColor: "primary", variant: undefined });

        // Default to empty without discarding a value from the form's initialValues.
        if (field.value.value === undefined) field.resetField({ value: "" });

        return () => {
            const messages = field.errorMessages();
            return (
                <>
                    <VOtpInput
                        {...defaults.value}
                        error={messages.length > 0}
                        modelValue={field.value.value}
                        onUpdate:modelValue={field.update}
                        onUpdate:focused={field.onFocused}
                        v-slots={slots}
                        {...field.inputAttrs()}
                    />
                    {/* VOtpInput has no error-messages prop of its own. */}
                    {messages.length > 0 && <VMessages active color="error" messages={messages} />}
                </>
            );
        };
    }
});

/**
 * A `v-otp-input` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VOtpInput prop, event and slot, and `rules` and
 * `validate-on` as the other Vq* fields do.
 */
export const VqOtpInput = VqOtpInputImpl as unknown as VqFieldComponent<
    typeof VqOtpInputImpl,
    typeof VOtpInput
>;
/** The instance a template ref to `VqOtpInput` holds. */
export type VqOtpInput = ComponentInstance<typeof VqOtpInputImpl>;
