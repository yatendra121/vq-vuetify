import { defineComponent, toRef } from "vue";
import { VMessages, VOtpInput } from "vuetify/components";
import { useVqField } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance } from "../../types";

const VqOtpInputImpl = defineComponent({
    name: "VqOtpInput",
    // Attrs go to the OTP input, not to the error messages beside it.
    inheritAttrs: false,
    props: {
        /** Path of the field in the enclosing form's values, e.g. `email` or `address.city`. */
        name: {
            type: String,
            required: true
        }
    },
    setup(props, { attrs, slots }) {
        const { value, resetField, errorMessage } = useVqField<string | undefined>(
            toRef(props, "name")
        );

        const defaults = useVqDefaults("VqOtpInput", { baseColor: "primary", variant: undefined });

        // Default to empty without discarding a value from the form's initialValues.
        if (value.value === undefined) resetField({ value: "" });

        return () => (
            <>
                <VOtpInput
                    {...defaults.value}
                    error={!!errorMessage.value}
                    v-model={value.value}
                    v-slots={slots}
                    {...attrs}
                ></VOtpInput>
                {/* VOtpInput has no error-messages prop of its own. */}
                {errorMessage.value && (
                    <VMessages active color="error" messages={errorMessage.value}></VMessages>
                )}
            </>
        );
    }
});

/**
 * A `v-otp-input` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VOtpInput prop, event and slot.
 */
export const VqOtpInput = VqOtpInputImpl as typeof VqOtpInputImpl & typeof VOtpInput;
/** The instance a template ref to `VqOtpInput` holds. */
export type VqOtpInput = ComponentInstance<typeof VqOtpInputImpl>;
