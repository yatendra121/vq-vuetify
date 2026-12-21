import { defineComponent, mergeProps, type Ref } from "vue";
import { VInput, VOtpInput } from "vuetify/components";
import {
    splitInputAttrs,
    useVqField,
    vqFieldEmits,
    vqFieldProps
} from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance, VqFieldComponent } from "../../types";

interface VInputSlotProps {
    isDisabled: Readonly<Ref<boolean>>;
    isReadonly: Readonly<Ref<boolean>>;
    /** Id of the message row, while it is shown. */
    messagesId: Readonly<Ref<string | undefined>>;
}

const VqOtpInputImpl = defineComponent({
    name: "VqOtpInput",
    // Attrs go to the OTP input, not to the VInput around it.
    inheritAttrs: false,
    props: vqFieldProps,
    emits: vqFieldEmits,
    setup(ownProps, { attrs, slots }) {
        const { props, defaults } = useVqDefaults(ownProps, "VqOtpInput");
        // Starts empty, without discarding a value from the form's initialValues.
        const field = useVqField<string | undefined>(props, attrs, { emptyValue: () => "" });

        return () => {
            const messages = field.errorMessages();
            const split = splitInputAttrs(mergeProps(defaults.value, field.inputAttrs()));
            // VOtpInput has no messages area and doesn't follow VForm's disabled or readonly
            // state; VInput gives it both, like every other field.
            return (
                // Centred like VOtpInput's boxes, the message included.
                <VInput
                    class="text-center"
                    errorMessages={messages}
                    {...split.input}
                    v-slots={{
                        default: ({ isDisabled, isReadonly, messagesId }: VInputSlotProps) => (
                            <VOtpInput
                                class="flex-grow-1"
                                error={messages.length > 0}
                                // Read with the code input, as Vuetify's own fields link theirs.
                                aria-describedby={messagesId.value}
                                disabled={isDisabled.value}
                                {...{ readonly: isReadonly.value || undefined }}
                                // VOtpInput splits a string: a number, such as `1234` from
                                // the server, would show empty boxes.
                                modelValue={
                                    field.value.value == null ? "" : String(field.value.value)
                                }
                                // VOtpInput handles paste and bulk delete itself, past `readonly`.
                                onUpdate:modelValue={(value: string) =>
                                    isReadonly.value || field.update(value)
                                }
                                onUpdate:focused={field.onFocused}
                                v-slots={slots}
                                {...split.rest}
                            />
                        )
                    }}
                />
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
