import {
    defineComponent,
    isReactive,
    isRef,
    onBeforeUnmount,
    onMounted,
    PropType,
    readonly,
    ref,
    toRef,
    toValue,
    watch
} from "vue";
import { SubmissionHandler, useForm, type GenericObject } from "vee-validate";
import { readErrorResponse, useAsyncAxios } from "@qnx/composables/axios";
import { ApiResponse, objectToFormData } from "@qnx/composables";
import { useFormStore } from "../../../store/reactivity/form";
import { provideFormId } from "../../../composables/context";

//types
import type { FormContext, FormOptions, SubmissionContext } from "vee-validate";
import type { AxiosError } from "axios";
import type { ApiResponseValue } from "@qnx/composables";
import type { ErrorResponse } from "@qnx/composables/axios";
import type { InitialValues } from "../../../types";
import type { ComponentInstance, HttpMethod } from "../../../types/component";

export type GenericFormValues = {
    [key: string]: unknown;
};

const submitProps = {
    /** URL the values are submitted to. */
    action: {
        type: String as PropType<string>,
        required: true as const
    },
    /** HTTP method of the request. */
    method: {
        type: String as PropType<HttpMethod>,
        default: () => "POST"
    },
    /** Send the values as `multipart/form-data` (needed for files) instead of JSON. */
    formData: {
        type: Boolean,
        default: () => false
    },
    /** Handles a successful response instead of emitting `submittedSuccess`. */
    successResponseHandler: {
        type: Function as PropType<
            (response: ApiResponseValue, actions: SubmissionContext) => void
        >
    },
    /**
     * Handles a failed request instead of the default: showing 422 field errors and
     * emitting `submittedError` or `submittedRequestError`.
     */
    errorResponseHandler: {
        type: Function as PropType<
            (response: AxiosError<ApiResponseValue>, actions: SubmissionContext) => void
        >
    }
};

interface SubmitProps {
    action: string;
    method: HttpMethod;
    formData: boolean;
    successResponseHandler?: (response: ApiResponseValue, actions: SubmissionContext) => void;
    errorResponseHandler?: (
        response: AxiosError<ApiResponseValue>,
        actions: SubmissionContext
    ) => void;
}

// Success and error carry an ApiResponse. The other two keep untyped payloads:
// typing them `unknown` would break handlers such as `(e) => e.message`.
const submitEmits = {
    /** The request succeeded (and no `successResponseHandler` is set). */
    submittedSuccess: (_response: ApiResponse) => true,
    /**
     * The server answered with an error body: a 400 or 422, or a `@qnx/response` error (one
     * with an `errorCode`) at any other status, such as 401, 403, 404 or 409. Its field errors
     * are already shown.
     */
    submittedError: (_response: ApiResponse) => true,
    /** Client-side validation failed, so nothing was sent. Gets vee-validate's invalid-submission context. */
    submittedClientError: null,
    /**
     * The request failed without a usable error body (a network error, a 5xx without an
     * `errorCode`, a 400/422 with no body). Gets the AxiosError. What a 401 does, such as
     * a redirect to the login page, is the app's to set, in an axios interceptor.
     */
    submittedRequestError: null
};

interface SubmitEmit {
    (event: "submittedSuccess", response: ApiResponse): void;
    (event: "submittedError", response: ApiResponse): void;
    (event: "submittedClientError", payload: unknown): void;
    (event: "submittedRequestError", payload: unknown): void;
}

/**
 * Shared submit pipeline of VqForm and useVqForm: validation, the request, busy
 * state and routing the outcome to handlers / events.
 */
const createSubmitHandler = (
    getFormId: () => string,
    props: SubmitProps,
    emit: SubmitEmit,
    handleSubmit: FormContext<any>["handleSubmit"]
) => {
    const formStore = useFormStore();

    const onFailure = (response: AxiosError<ApiResponseValue>, actions: SubmissionContext) => {
        if (props.errorResponseHandler) {
            props.errorResponseHandler(response, actions);
            return;
        }

        // readErrorResponse throws when there is no error body to read: no response, or
        // a status other than 400/422 without a `@qnx/response` error body.
        let error: ErrorResponse<ApiResponseValue>;
        try {
            error = readErrorResponse(response);
        } catch {
            console.error(response);
            emit("submittedRequestError", response);
            return;
        }

        if (error.data) {
            const apiResponse = new ApiResponse(error.data);
            actions.setErrors(apiResponse.getErrors());
            emit("submittedError", apiResponse);
            return;
        }

        // A 400/422 without a body: nothing to show on the fields, but the submit
        // still failed, and without an event the form would just do nothing.
        emit("submittedRequestError", response);
    };

    const onSubmit: SubmissionHandler<GenericFormValues> = (values, actions) => {
        const formId = getFormId();

        // Pressing Enter in a field submits implicitly, even while the submit
        // button shows its loading state.
        if (formStore.forms[formId]?.busy) return;

        const postData = props.formData ? objectToFormData(values) : values;

        formStore.changeBusy(formId, true);

        return useAsyncAxios<ApiResponseValue>(props.action, {
            method: props.method,
            data: postData
        })
            .then(
                (response) => {
                    if (props.successResponseHandler) {
                        props.successResponseHandler(response, actions);
                        return;
                    }
                    const apiResponse = new ApiResponse(response);
                    emit("submittedSuccess", apiResponse);
                },
                (response: AxiosError<ApiResponseValue>) => onFailure(response, actions)
            )
            .finally(() => {
                formStore.changeBusy(formId, false);
            });
    };

    return handleSubmit(onSubmit, (context) => {
        emit("submittedClientError", context);
    });
};

/**
 * A form that validates its Vq* fields with vee-validate, then submits their values to
 * `action` and reports the outcome through its events. Server validation errors (422)
 * are shown on the matching fields.
 */
export const VqForm = defineComponent({
    name: "VqForm",
    props: {
        /** Unique id of the form; a `VqSubmitBtn` outside the form targets it with `form`. */
        id: {
            type: String as PropType<string>,
            required: true
        },
        ...submitProps,
        /** Starting values; a new object resets the form to it. */
        initialValues: {
            type: Object as PropType<InitialValues | undefined>,
            default: () => undefined
        },
        /**
         * Maps form fields to paths in `initialValues`, e.g. `{ city: "address.city" }`
         * or `{ tagIds: "tags.*.id" }`.
         */
        valuesSchema: {
            type: Object as PropType<Record<string, string>>,
            default: () => undefined
        },
        /** vee-validate schema: a yup/zod typed schema or an object of rules per field. */
        validationSchema: {
            type: Object,
            default: undefined
        }
    },
    emits: submitEmits,
    setup(props, { attrs, emit, slots }) {
        provideFormId(readonly(toRef(props, "id")));

        const formStore = useFormStore();
        onMounted(() => {
            formStore.addForm(props.id);
        });
        watch(
            () => props.id,
            (newId, oldId) => {
                formStore.removeForm(oldId);
                formStore.addForm(newId);
            }
        );
        onBeforeUnmount(() => formStore.removeForm(props.id));

        // Same guard as vee-validate's own <Form>: useForm only enables schema
        // validation for a schema present at creation, but then follows the ref.
        const validationSchema = toRef(props, "validationSchema");
        const { handleSubmit, resetForm } = useForm({
            validationSchema: validationSchema.value ? validationSchema : undefined,
            initialValues: transformObjValues(props.initialValues, props.valuesSchema)
        });

        const initialValues = toRef(props, "initialValues");
        watch(initialValues, () => {
            resetForm({
                values: transformObjValues(props.initialValues, props.valuesSchema)
            });
        });

        const onFinalSubmit = createSubmitHandler(() => props.id, props, emit, handleSubmit);

        return () => (
            <>
                <form novalidate id={props.id} onSubmit={onFinalSubmit} {...attrs}>
                    {slots.default?.()}
                </form>
            </>
        );
    }
});

/** The form component `useVqForm` returns, bound to the form it created. */
const defineFormWrapper = (formId: string, handleSubmit: FormContext<any>["handleSubmit"]) =>
    defineComponent({
        props: submitProps,
        emits: submitEmits,
        setup(props, { attrs, emit, slots }) {
            provideFormId(readonly(ref(formId)));

            const formStore = useFormStore();
            onMounted(() => {
                formStore.addForm(formId);
            });
            onBeforeUnmount(() => formStore.removeForm(formId));

            const onSubmit = createSubmitHandler(() => formId, props, emit, handleSubmit);

            return () => (
                <>
                    <form novalidate id={formId} onSubmit={onSubmit} {...attrs}>
                        {slots.default?.()}
                    </form>
                </>
            );
        }
    });

/**
 * The form component of `useVqForm`: a `<form>` that submits the values of the form
 * `useVqForm` created to `action`, with VqForm's submit props and events.
 */
export type VqFormWrapper = ReturnType<typeof defineFormWrapper>;

/**
 * Pass a type argument to type the form's values: `useVqForm<MyValues>({...})`.
 * Without one, values stay untyped (`any`) as before; they are never inferred
 * from `initialValues`, since that would reject reads of fields not listed there.
 */
export interface VqFormOption<TValues extends GenericObject = any> extends FormOptions<TValues> {
    /** Unique id of the form; a `VqSubmitBtn` outside the form targets it with `form`. */
    formId: string;
    /** Maps form fields to paths in `initialValues`, as VqForm's `values-schema` does. */
    valuesSchema?: any;
    /** vee-validate schema: a yup/zod typed schema or an object of rules per field. */
    validationSchema?: any;
}

export interface UseVqFormReturn<TValues extends GenericObject = any> {
    /** The form component to render; its fields read and write this form's values. */
    wrapper: VqFormWrapper;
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
 * const { wrapper: Form, values } = useVqForm<{ email: string }>({ formId: "login" });
 * // <Form action="login" @submitted-success="onLogin"><VqTextField name="email" /></Form>
 */
export const useVqForm = <TValues extends GenericObject = any>(
    opts: VqFormOption<NoInfer<TValues>>
): UseVqFormReturn<TValues> => {
    const { formId, valuesSchema, ...formOptions } = opts;

    const form = useForm<TValues>({
        ...formOptions,
        initialValues: transformObjValues(toValue(opts.initialValues), valuesSchema)
    });
    const { resetForm, handleSubmit } = form;

    // Plain objects are valid `initialValues` too; only reactive sources can change.
    const source = opts.initialValues as unknown;
    if (isRef(source) || isReactive(source) || typeof source === "function") {
        watch(source as () => unknown, () => {
            resetForm({
                values: transformObjValues(toValue(opts.initialValues), valuesSchema)
            });
        });
    }

    const wrapper = defineFormWrapper(formId, handleSubmit);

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

const resolveSchemaPath = (item: unknown, segments: string[]): unknown => {
    let current = item;
    for (const [index, segment] of segments.entries()) {
        if (segment === "*") {
            if (!Array.isArray(current)) return undefined;
            const rest = segments.slice(index + 1);
            return current.map((element) => resolveSchemaPath(element, rest));
        }
        current = (current as Record<string, unknown> | null | undefined)?.[segment];
    }
    return current;
};

const transformObjValues = (item: any, schema: { [key: string]: string } | undefined) => {
    if (!item || !schema) return item;
    const mapped: Record<string, unknown> = {};
    for (const [key, path] of Object.entries(schema)) {
        mapped[key] = resolveSchemaPath(item, path.split("."));
    }
    return { ...item, ...mapped };
};

/** The instance a template ref to `VqForm` holds. */
export type VqForm = ComponentInstance<typeof VqForm>;
