import { defineComponent, ref, type PropType } from "vue";
import { VMenu, VTextField, VTimePicker } from "vuetify/components";
import type { ComponentInstance, VqFieldComponent } from "../../types";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";

type VTimePickerProps = ComponentInstance<typeof VTimePicker>["$props"];
type VMenuProps = ComponentInstance<typeof VMenu>["$props"];

// Vuetify core has no time input yet (VTimeInput is in labs), so this follows the
// shape of VDateInput and VColorInput: a text field with the picker in a menu.
const VqTimePickerImpl = defineComponent({
    name: "VqTimePicker",
    // Attrs go to the text field by hand, after the bindings above them.
    inheritAttrs: false,
    props: {
        ...vqFieldProps,
        /** Props for the VTimePicker in the menu, e.g. `{ format: "24hr" }`. */
        pickerProps: {
            type: Object as PropType<VTimePickerProps>,
            default: undefined
        },
        /** Props for the VMenu. */
        menuProps: {
            type: Object as PropType<VMenuProps>,
            default: undefined
        }
    },
    emits: vqFieldEmits,
    setup(props, { attrs, slots }) {
        const defaults = useVqDefaults("VqTimePicker");
        const field = useVqField<string | undefined>(props, attrs);
        const value = field.value;
        const menu = ref(false);

        // The field is read-only, so the keyboard opens the menu; Enter still submits.
        const onKeydown = (event: KeyboardEvent) => {
            if (event.key === " " || event.key === "ArrowDown") {
                event.preventDefault();
                menu.value = true;
            }
        };

        return () => (
            <VTextField
                {...defaults.value}
                modelValue={value.value}
                // The field is read-only, so this is only its clear icon.
                onUpdate:modelValue={(val: string | null) => field.update(val || undefined)}
                // Focus stays on the field while its menu is open; leaving both is a blur.
                onUpdate:focused={(focused: boolean) => field.onFocused(focused || menu.value)}
                errorMessages={field.errorMessages()}
                focused={menu.value || undefined}
                readonly
                {...{ onKeydown }}
                v-slots={slots}
                {...field.inputAttrs()}
            >
                <VMenu
                    modelValue={menu.value}
                    onUpdate:modelValue={(open: boolean) => {
                        menu.value = open;
                        if (!open) field.onFocused(false);
                    }}
                    activator="parent"
                    closeOnContentClick={false}
                    minWidth={0}
                    {...props.menuProps}
                >
                    <VTimePicker
                        modelValue={value.value}
                        onUpdate:modelValue={(val: string | null) => field.update(val ?? undefined)}
                        {...props.pickerProps}
                    />
                </VMenu>
            </VTextField>
        );
    }
});

/**
 * A read-only text field with a `VTimePicker` in a menu, bound to the form field `name`
 * (an `HH:mm` string) and showing its validation error. Takes every VTextField prop, event
 * and slot; `picker-props` and `menu-props` go to the picker and its menu, as in VDateInput.
 */
export const VqTimePicker = VqTimePickerImpl as unknown as VqFieldComponent<
    typeof VqTimePickerImpl,
    typeof VTextField
>;
/** The instance a template ref to `VqTimePicker` holds. */
export type VqTimePicker = ComponentInstance<typeof VqTimePickerImpl>;
