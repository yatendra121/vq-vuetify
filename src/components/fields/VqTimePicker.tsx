import { defineComponent, inject, ref, useId, type PropType, type Ref } from "vue";
import { VMenu, VTextField, VTimePicker } from "vuetify/components";
import type { ComponentInstance, VqFieldComponent } from "../../types";
import { booleanAttr, useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";

type VTimePickerProps = ComponentInstance<typeof VTimePicker>["$props"];
type VMenuProps = ComponentInstance<typeof VMenu>["$props"];

// What Vuetify's VForm provides to its inputs; `vuetify` doesn't export the key.
const FormKey = Symbol.for("vuetify:form");
interface VuetifyForm {
    isDisabled: Readonly<Ref<boolean>>;
    isReadonly: Readonly<Ref<boolean>>;
}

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
            type: Object as PropType<VTimePickerProps>
        },
        /** Props for the VMenu. */
        menuProps: {
            type: Object as PropType<VMenuProps>
        }
    },
    emits: vqFieldEmits,
    setup(ownProps, { attrs, slots }) {
        const { props, defaults } = useVqDefaults(ownProps, "VqTimePicker", {
            prependIcon: "$clock"
        });
        const field = useVqField<string | null | undefined>(props, attrs);
        const value = field.value;
        const menu = ref(false);
        const autoId = useId();
        const menuId = () => props.menuProps?.id ?? `vq-time-picker-${autoId}`;
        const form = inject<VuetifyForm | null>(FormKey, null);
        // The text field is always read-only, so whether the value can change is decided here:
        // the field's own `disabled` / `readonly` first, else the form's, as in Vuetify.
        const own = (name: string) =>
            booleanAttr(attrs, name) ?? booleanAttr(defaults.value, name);
        const locked = () =>
            (own("disabled") ?? !!form?.isDisabled.value) ||
            (own("readonly") ?? !!form?.isReadonly.value);

        // The field is read-only, so the keyboard opens the menu; Enter still submits.
        const onKeydown = (event: KeyboardEvent) => {
            if (!locked() && (event.key === " " || event.key === "ArrowDown")) {
                event.preventDefault();
                menu.value = true;
            }
        };

        return () => (
            <VTextField
                {...defaults.value}
                modelValue={value.value}
                // The field is read-only, so this is only its clear icon. It stores `null`, as
                // Vuetify's inputs do: JSON would leave `undefined` out of an update.
                onUpdate:modelValue={(val: string | null) => field.update(val || null)}
                // Focus stays on the field while its menu is open; leaving both is a blur.
                onUpdate:focused={(focused: boolean) => field.onFocused(focused || menu.value)}
                errorMessages={field.errorMessages()}
                focused={menu.value || undefined}
                readonly
                // As VSelect; a plain text input may not have `aria-expanded`.
                role="combobox"
                // On the input, where focus is: VMenu marks only the wrapper it opens from.
                aria-haspopup="dialog"
                aria-expanded={menu.value ? "true" : "false"}
                aria-controls={menu.value ? menuId() : undefined}
                {...{ onKeydown }}
                {...field.inputAttrs()}
                v-slots={{
                    ...slots,
                    // The app's own content goes next to the menu, as in VDateInput.
                    default: () => [
                        <VMenu
                            modelValue={menu.value}
                            onUpdate:modelValue={(open: boolean) => {
                                menu.value = open;
                                if (!open) field.onFocused(false);
                            }}
                            activator="parent"
                            closeOnContentClick={false}
                            disabled={locked()}
                            minWidth={0}
                            {...props.menuProps}
                            id={menuId()}
                        >
                            <VTimePicker
                                modelValue={value.value}
                                onUpdate:modelValue={field.update}
                                {...props.pickerProps}
                            />
                        </VMenu>,
                        slots.default?.()
                    ]
                }}
            />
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
