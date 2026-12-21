import {
    defineComponent,
    isReactive,
    isRef,
    mergeProps,
    toValue,
    watch,
    type SlotsType,
    type VNodeChild
} from "vue";
import { useForm, type GenericObject } from "vee-validate";
import {
    submitEmits,
    submitProps,
    useFormSubmit,
    type VqFormSlotProps
} from "../../composables/useFormSubmit";
import { applyValuesSchema } from "../../utils/values";
import { isSameData } from "../../utils/equal";
import { useAutoId } from "../../composables/context";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { FormContext, FormOptions } from "vee-validate";

/** The form component `useVqForm` returns, bound to the form it created. */
const defineFormWrapper = <TValues extends GenericObject>(
    formId: string,
    form: FormContext<TValues>
) =>
    defineComponent({
        inheritAttrs: false,
        props: submitProps,
        emits: submitEmits,
        slots: Object as SlotsType<{ default?: (props: VqFormSlotProps<TValues>) => VNodeChild }>,
        setup(ownProps, { attrs, emit, slots, expose }) {
            // The same form as VqForm, so the same defaults.
            const { props, defaults } = useVqDefaults(ownProps, "VqForm");
            const { exposed, render } = useFormSubmit(() => formId, props, emit, form);
            expose(exposed);

            return () => render(mergeProps(defaults.value, attrs), slots);
        }
    });

/**
 * The form component of `useVqForm`: a `<form>` that submits the values of the form
 * `useVqForm` created to `action`, with VqForm's submit props and events. Its default
 * slot's `values` and `errors` are typed by `TValues`.
 */
export type VqFormWrapper<TValues extends GenericObject = any> = ReturnType<
    typeof defineFormWrapper<TValues>
>;

/**
 * Pass a type argument to type the form's values: `useVqForm<MyValues>({...})`.
 * Without one, values stay untyped (`any`) as before; they are never inferred
 * from `initialValues`, since that would reject reads of fields not listed there.
 */
export interface VqFormOption<TValues extends GenericObject = any> extends FormOptions<TValues> {
    /**
     * Id of the form, needed only for a `VqSubmitBtn` outside the form, which targets it
     * with `form`. Generated when not set.
     */
    formId?: string;
    /**
     * Maps form fields to paths in `initialValues`, as VqForm's `values-schema` does, e.g.
     * `{ city: "address.city" }`.
     */
    valuesSchema?: Record<string, string>;
}

export interface UseVqFormReturn<TValues extends GenericObject = any> {
    /** The form component to render; its fields read and write this form's values. */
    wrapper: VqFormWrapper<TValues>;
    resetForm: FormContext<TValues>["resetForm"];
    values: FormContext<TValues>["values"];
    errors: FormContext<TValues>["errors"];
    meta: FormContext<TValues>["meta"];
    setFieldValue: FormContext<TValues>["setFieldValue"];
    setValues: FormContext<TValues>["setValues"];
    setErrors: FormContext<TValues>["setErrors"];
    validate: FormContext<TValues>["validate"];
}

/**
 * Creates a form in script, for access to its values and helpers (`setFieldValue`,
 * `resetForm`, ...). Render the returned `wrapper` around the Vq* fields.
 *
 * @example
 * const { wrapper: Form, values } = useVqForm<{ email: string }>();
 * // <Form action="login" @success="onLogin"><VqTextField name="email" /></Form>
 */
export const useVqForm = <TValues extends GenericObject = any>(
    opts: VqFormOption<NoInfer<TValues>> = {}
): UseVqFormReturn<TValues> => {
    const { formId: givenId, valuesSchema, ...formOptions } = opts;
    const formId = givenId ?? useAutoId("vq-form");

    const form = useForm<TValues>({
        ...formOptions,
        initialValues: applyValuesSchema(toValue(opts.initialValues), valuesSchema)
    });
    const { resetForm } = form;

    // Plain objects are valid `initialValues` too; only reactive sources can change.
    const source = opts.initialValues as unknown;
    if (isRef(source) || isReactive(source) || typeof source === "function") {
        watch(source as () => unknown, (values, oldValues) => {
            // A getter's new object with the same content (it re-ran for another
            // dependency) keeps what the user typed. The same object changed in place
            // (a reactive source) is new content.
            if (values !== oldValues && isSameData(values, oldValues)) return;
            resetForm({
                values: applyValuesSchema(toValue(opts.initialValues), valuesSchema) ?? undefined
            });
        });
    }

    const wrapper = defineFormWrapper(formId, form);

    return {
        wrapper,
        resetForm,
        values: form.values,
        errors: form.errors,
        meta: form.meta,
        setFieldValue: form.setFieldValue,
        setValues: form.setValues,
        setErrors: form.setErrors,
        validate: form.validate
    };
};
