import { defineComponent, isReactive, isRef, toValue, watch, type SlotsType } from "vue";
import { useForm, type GenericObject } from "vee-validate";
import {
    submitEmits,
    submitProps,
    type SubmitEvents,
    useFormSubmit,
    type VqFormExposed,
    type VqFormSlots
} from "../../composables/useFormSubmit";
import { applyValuesSchema } from "../../utils/values";
import { isSameData } from "../../utils/equal";
import { useAutoId } from "../../composables/context";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { FormContext, FormOptions } from "vee-validate";
import type { OwnComponent, TemplateComponent, VSlots } from "../../types";

/** The form component `useVqForm` returns, bound to the form it created. */
const defineFormWrapper = <TValues extends GenericObject>(
    formId: string,
    form: FormContext<TValues>
) =>
    defineComponent({
        // The same form as VqForm, so the same defaults.
        name: "VqForm",
        inheritAttrs: false,
        props: submitProps,
        emits: submitEmits,
        slots: Object as SlotsType<VqFormSlots<TValues>>,
        setup: (ownProps, context) =>
            useFormSubmit(() => formId, form, useVqDefaults(ownProps), context)
    }) as VqFormWrapper<TValues>;

/**
 * The form component of `useVqForm`: a `<form>` that submits the values of the form
 * `useVqForm` created to `action`, with VqForm's submit props and events. Its default
 * slot's `values` and `errors` are typed by `TValues`.
 */
export type VqFormWrapper<TValues extends GenericObject = any> = OwnComponent<
    typeof submitProps,
    SubmitEvents,
    VqFormExposed<TValues>
> &
    TemplateComponent<VSlots<VqFormSlots<TValues>>, VqFormSlots<TValues>>;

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
    id?: string;
    /**
     * Maps form fields to paths in `initialValues`, as VqForm's `values-schema` does, e.g.
     * `{ city: "address.city" }`.
     */
    valuesSchema?: Record<string, string>;
}

/** What `useVqForm` returns: the form component to render, and the form's values and helpers. */
export interface UseVqFormReturn<TValues extends GenericObject = any> extends Pick<
    FormContext<TValues>,
    "values" | "errors" | "meta" | "setFieldValue" | "setValues" | "setErrors" | "validate"
> {
    /** Restores the initial values (or the given ones) and clears the errors, as on a VqForm ref. */
    reset: FormContext<TValues>["resetForm"];
    /** The form component to render; its fields read and write this form's values. */
    wrapper: VqFormWrapper<TValues>;
}

/**
 * Creates a form in script, for access to its values and helpers (`setFieldValue`,
 * `reset`, ...). Render the returned `wrapper` around the Vq* fields.
 *
 * @example
 * const { wrapper: Form, values } = useVqForm<{ email: string }>();
 * // <Form action="login" @success="onLogin"><VqTextField name="email" /></Form>
 */
export const useVqForm = <TValues extends GenericObject = any>(
    opts: VqFormOption<NoInfer<TValues>> = {}
): UseVqFormReturn<TValues> => {
    const { id, valuesSchema, ...formOptions } = opts;
    const formId = id ?? useAutoId("vq-form");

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

    return {
        wrapper: defineFormWrapper(formId, form),
        reset: resetForm,
        values: form.values,
        errors: form.errors,
        meta: form.meta,
        setFieldValue: form.setFieldValue,
        setValues: form.setValues,
        setErrors: form.setErrors,
        validate: form.validate
    };
};
