import { camelize, defineComponent, h, mergeProps, type Component } from "vue";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";

const camelizeKeys = (attrs: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(attrs).map(([key, value]) => [camelize(key), value]));

interface VqFieldOptions {
    /**
     * The value a field starts with when the form has none for it, such as `false` for an
     * unchecked checkbox, so it is submitted instead of left out. Gets the input's props,
     * with camelCase keys.
     */
    emptyValue?: (attrs: Record<string, unknown>) => unknown;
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
 *
 * Mark each call `/* @__PURE__ *\/`, so a bundler can drop a field the app doesn't import.
 */
export const defineVqField = (
    componentName: string,
    Field: Component,
    options: VqFieldOptions = {}
) =>
    defineComponent({
        name: componentName,
        // Attrs are merged by hand onto the input, over the bindings.
        inheritAttrs: false,
        props: vqFieldProps,
        emits: vqFieldEmits,
        setup(ownProps, { attrs, slots }) {
            const { props, defaults } = useVqDefaults(ownProps, componentName);
            const field = useVqField(props, attrs, {
                emptyValue:
                    options.emptyValue &&
                    // The props the input gets: the app's, over those in its defaults.
                    (() => options.emptyValue!({ ...defaults.value, ...camelizeKeys(attrs) }))
            });

            return () =>
                h(
                    Field,
                    mergeProps(
                        defaults.value,
                        {
                            modelValue: field.value.value,
                            "onUpdate:modelValue": field.update,
                            "onUpdate:focused": field.onFocused,
                            // Vuetify shows these in the field's message area, in error state.
                            errorMessages: field.errorMessages()
                        },
                        field.inputAttrs()
                    ),
                    slots
                );
        }
    });
