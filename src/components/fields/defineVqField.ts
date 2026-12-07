import { defineComponent, h, mergeProps, type Component } from "vue";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";

interface VqFieldOptions {
    /**
     * The value a field starts with when the form has none for it, such as `false` for an
     * unchecked checkbox, so it is submitted instead of left out.
     */
    emptyValue?: (attrs: Record<string, unknown>) => unknown;
}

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
        setup(props, { attrs, slots }) {
            const field = useVqField(props, attrs, {
                emptyValue: options.emptyValue && (() => options.emptyValue!(attrs))
            });
            const defaults = useVqDefaults(componentName);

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
