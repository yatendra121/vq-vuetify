import { ref, type PropType, type VNode } from "vue";
import { VDialog, VMenu, VTextField } from "vuetify/components";
import type { ComponentInstance } from "../../types";

// Lets the keyboard open a picker from its read-only text field, which otherwise only
// opens on click. Enter is left alone because it submits the form.
const openPickerOnKeydown = (open: () => void) => (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "ArrowDown") {
        event.preventDefault();
        open();
    }
};

// `id` and `placeholder` describe the text field the user sees; every other attr
// configures the picker in the menu.
const splitPickerAttrs = (attrs: Record<string, unknown>) => {
    const { id, placeholder, ...pickerAttrs } = attrs;
    const fieldAttrs: Record<string, unknown> = {};
    if (id !== undefined) fieldAttrs.id = id;
    if (placeholder !== undefined) fieldAttrs.placeholder = placeholder;
    return { fieldAttrs, pickerAttrs };
};

/** Internal — the props VqDatePicker, VqTimePicker and VqColorPicker share. */
export const pickerFieldProps = {
    /** Path of the field in the enclosing form's values, e.g. `email` or `address.city`. */
    name: {
        type: String,
        required: true as const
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
    /** Props for the text field; other attrs go to the picker. */
    fieldProps: {
        type: Object as PropType<ComponentInstance<typeof VTextField>["$props"]>,
        default: undefined
    }
};

interface PickerFieldProps {
    label: string;
    type: boolean;
    fieldProps?: Record<string, unknown>;
}

/**
 * Internal — the read-only text field a picker opens from, in a menu (or a dialog with
 * `type`). `id` and `placeholder` go to the text field, other attrs to the picker.
 * Space or ArrowDown opens it from the keyboard.
 */
export const usePickerField = (props: PickerFieldProps, attrs: Record<string, unknown>) => {
    const open = ref(false);
    const onKeydown = openPickerOnKeydown(() => (open.value = true));

    const render = (
        fieldValue: unknown,
        errorMessage: string | undefined,
        picker: (pickerAttrs: Record<string, unknown>) => VNode
    ) => {
        const View = props.type ? VDialog : VMenu;
        const { fieldAttrs, pickerAttrs } = splitPickerAttrs(attrs);
        return (
            <VTextField
                modelValue={fieldValue}
                error={!!errorMessage}
                error-messages={errorMessage}
                messages={errorMessage}
                active={open.value}
                focused={open.value}
                label={props.label}
                readonly
                {...{ onKeydown }}
                {...fieldAttrs}
                {...props.fieldProps}
            >
                <View
                    close-on-content-click={false}
                    v-model={open.value}
                    activator="parent"
                    width="auto"
                >
                    {picker(pickerAttrs)}
                </View>
            </VTextField>
        );
    };

    return { open, render };
};
