import { defineComponent, h, mergeProps, toRef, type Component } from "vue";
import { useVqField } from "../../composables/useVqField";

/**
 * Internal — defines a Vq* wrapper that binds a Vuetify input to the form field `name`:
 * the input shows the field's value and its validation error. Every other attr, event
 * and slot goes to the input, and an attr given by the app wins over these defaults.
 */
export const defineVqField = (componentName: string, Field: Component) =>
    defineComponent({
        name: componentName,
        // Attrs are merged by hand onto the input, over the bindings.
        inheritAttrs: false,
        props: {
            /** Path of the field in the enclosing form's values, e.g. `email` or `address.city`. */
            name: {
                type: String,
                required: true
            }
        },
        setup(props, { attrs, slots }) {
            const { value, errorMessage } = useVqField(toRef(props, "name"));

            return () =>
                h(
                    Field,
                    mergeProps(
                        {
                            modelValue: value.value,
                            "onUpdate:modelValue": (val: unknown) => (value.value = val),
                            // Vuetify shows these in the field's message area, in error state.
                            errorMessages: errorMessage.value
                        },
                        attrs
                    ),
                    slots
                );
        }
    });
