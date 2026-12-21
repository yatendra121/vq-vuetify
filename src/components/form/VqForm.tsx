import {
    computed,
    defineComponent,
    mergeProps,
    toRef,
    watch,
    type PropType,
    type SlotsType,
    type VNodeChild
} from "vue";
import { useForm } from "vee-validate";
import {
    submitEmits,
    submitProps,
    useFormSubmit,
    type VqFormExposed,
    type VqFormSlotProps
} from "../../composables/useFormSubmit";
import { applyValuesSchema } from "../../utils/values";
import { isSameData } from "../../utils/equal";
import { useAutoId } from "../../composables/context";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance } from "../../types";

/**
 * A form that validates its Vq* fields with vee-validate, then submits their values to
 * `action` and reports the outcome through its events. Server validation errors (422)
 * are shown on the matching fields.
 */
export const VqForm = defineComponent({
    name: "VqForm",
    // Attrs go to the <form>, after its own id and submit handler.
    inheritAttrs: false,
    props: {
        /**
         * Id of the form, needed only for a `VqSubmitBtn` outside the form, which targets
         * it with `form`. Generated when not set.
         */
        id: {
            type: String as PropType<string>,
            default: undefined
        },
        ...submitProps,
        /**
         * Starting values. Values with other content reset the form to them; an equal
         * object, such as an inline `{ ... }` made again on a parent render, does nothing.
         */
        initialValues: {
            type: Object as PropType<object | undefined>,
            default: undefined
        },
        /**
         * Maps form fields to paths in `initialValues`, e.g. `{ city: "address.city" }`
         * or `{ tagIds: "tags.*.id" }`.
         */
        valuesSchema: {
            type: Object as PropType<Record<string, string>>,
            default: undefined
        },
        /** vee-validate schema: a yup/zod typed schema or an object of rules per field. */
        validationSchema: {
            type: Object,
            default: undefined
        }
    },
    emits: submitEmits,
    slots: Object as SlotsType<{ default?: (props: VqFormSlotProps) => VNodeChild }>,
    setup(ownProps, { attrs, emit, slots, expose }) {
        const { props, defaults } = useVqDefaults(ownProps, "VqForm");
        const autoId = useAutoId("vq-form");
        const formId = computed(() => props.id ?? autoId);

        // Same guard as vee-validate's own <Form>: useForm only enables schema
        // validation for a schema present at creation, but then follows the ref.
        const validationSchema = toRef(props, "validationSchema");
        const form = useForm({
            validationSchema: validationSchema.value ? validationSchema : undefined,
            initialValues: applyValuesSchema(props.initialValues, props.valuesSchema)
        });

        // By content: an inline object is new on every parent render, and resetting then
        // would throw away what the user typed.
        watch(
            () => props.initialValues,
            (values, oldValues) => {
                if (isSameData(values, oldValues)) return;
                form.resetForm({ values: applyValuesSchema(values, props.valuesSchema) });
            }
        );

        const { exposed, render } = useFormSubmit(() => formId.value, props, emit, form);
        expose(exposed);

        return () => render(mergeProps(defaults.value, attrs), slots);
    }
});

/**
 * The instance a template ref to `VqForm` holds, with `submit()`, `validate()`, `reset()`,
 * `resetValidation()`, the setters, and the form's `values`, `errors`, `meta` and `loading`.
 */
export type VqForm = ComponentInstance<typeof VqForm> & VqFormExposed;
