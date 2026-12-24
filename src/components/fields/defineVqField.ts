import { defineComponent, h, mergeProps, type Component } from "vue";
import {
    useMenuFocus,
    useVqField,
    vqFieldEmits,
    vqFieldProps,
    type VqFieldComponent
} from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { camelizeKeys } from "../../utils/attrs";

interface VqFieldOptions {
    /**
     * The value a field starts with when the form has none for it, such as `false` for an
     * unchecked checkbox, so it is submitted instead of left out. Gets the input's props,
     * with camelCase keys.
     */
    emptyValue?: (attrs: Record<string, unknown>) => unknown;
    /** More props for the input, which the app's own win over. Gets the same as `emptyValue`. */
    inputProps?: (attrs: Record<string, unknown>) => Record<string, unknown>;
    /** The input opens a menu that takes the focus, which isn't leaving the field. */
    menu?: boolean;
}

/**
 * Internal — the empty value of a checkbox or switch: on its own it starts unchecked, as its
 * false-value, so an untouched one is submitted too. One of a group (`value` or `multiple`)
 * adds to a list and has no such value.
 */
export const toggleEmptyValue = (attrs: Record<string, unknown>) =>
    attrs.value !== undefined || (attrs.multiple !== undefined && attrs.multiple !== false)
        ? undefined
        : (attrs.falseValue ?? false);

/** Internal — a number attr as the app set it (`min="10"` or `:min="10"`), else `fallback`. */
export const numberAttr = (attrs: Record<string, unknown>, name: string, fallback: number) => {
    const value = Number(attrs[name] ?? fallback);
    return Number.isFinite(value) ? value : fallback;
};

/**
 * Internal — defines a Vq* wrapper that binds a Vuetify input to the form field `name`:
 * the input shows the field's value and its validation error, and reports its changes and
 * blur to the form. Every other attr, event and slot goes to the input, and an attr given
 * by the app wins over these bindings. The props set in `createVuetify({ defaults })` for
 * `componentName` go to the input too.
 */
export const defineVqField = <Input extends Component>(
    componentName: string,
    Field: Input,
    options: VqFieldOptions = {}
) =>
    defineComponent({
        name: componentName,
        // Attrs are merged by hand onto the input, over the bindings.
        inheritAttrs: false,
        props: vqFieldProps,
        emits: vqFieldEmits,
        setup(ownProps, { attrs, slots, expose }) {
            const { props, defaults } = useVqDefaults(ownProps);
            // The props the input gets: the app's, over those in its defaults.
            const allAttrs = () => ({ ...defaults.value, ...camelizeKeys(attrs) });
            const field = useVqField(props, attrs, {
                emptyValue: options.emptyValue && (() => options.emptyValue!(allAttrs()))
            });
            expose(field.exposed);
            const menu = options.menu ? useMenuFocus(field.onFocused, defaults, attrs) : undefined;

            return () =>
                h(
                    Field,
                    mergeProps(
                        options.inputProps?.(allAttrs()) ?? {},
                        defaults.value,
                        {
                            modelValue: field.value.value,
                            "onUpdate:modelValue": field.update,
                            "onUpdate:focused": menu?.onTextFocused ?? field.onFocused,
                            // Vuetify shows these in the field's message area, in error state.
                            errorMessages: field.errorMessages()
                        },
                        field.inputAttrs(),
                        menu ? { menuProps: menu.menuProps() } : {}
                    ),
                    slots
                );
        }
    }) as unknown as VqFieldComponent<Input>;
