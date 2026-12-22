import {
    computed,
    h,
    mergeProps,
    onBeforeUnmount,
    onMounted,
    provide,
    reactive,
    ref,
    watch,
    type ExtractPropTypes,
    type PropType,
    type Ref,
    type SetupContext,
    type SlotsType,
    type VNodeChild
} from "vue";
import { VForm } from "vuetify/components";
import { ApiResponse, objectToFormData, readErrorResponse, useAsyncAxios } from "@qnx/composables";
import { isResponseBody, toApiResponse } from "../utils/apiResponse";
import { withQuery } from "../utils/query";
import { useReportError } from "../utils/reportError";
import { useFormStore } from "../stores/form";
import { formIdKey, formResettingKey, formValidateOnKey } from "./context";
import type { VqValidateOn } from "./useVqField";

import type {
    FormContext,
    GenericObject,
    InvalidSubmissionContext,
    SubmissionContext,
    SubmissionHandler
} from "vee-validate";
import type { AxiosError } from "axios";
import type { ApiResponseValue, ErrorResponse } from "@qnx/composables";
import type { EmitsOf, HttpMethod } from "../types";

/** Internal — the submit props VqForm and useVqForm's form component share. */
export const submitProps = {
    /** URL the values are submitted to. */
    action: {
        type: String,
        required: true as const
    },
    /** HTTP method of the request. `GET` sends the values as the query. */
    method: {
        type: String as PropType<HttpMethod>,
        default: "POST"
    },
    /**
     * Disables every field and its `VqSubmitBtn`, and blocks submitting, as Vuetify's
     * VForm `disabled` does.
     */
    disabled: {
        type: Boolean,
        default: false
    },
    /**
     * When the form's fields validate: `"input"` (every change), `"blur"`, or `"submit"`
     * (the default). A field's own `validate-on` wins, as with Vuetify's VForm.
     */
    validateOn: {
        type: String as PropType<VqValidateOn>,
        default: undefined
    },
    /** Makes every field read-only, as Vuetify's VForm `readonly` does. */
    readonly: {
        type: Boolean,
        default: false
    },
    /** Send the values as `multipart/form-data` (needed for files) instead of JSON. */
    formData: {
        type: Boolean,
        default: false
    },
    /**
     * Handles a failed request instead of the form, which then shows no field errors and
     * emits neither `error` nor `requestError`.
     *
     * @deprecated Use `@error`, which also gets the axios error, and `@request-error`.
     */
    errorResponseHandler: {
        type: Function as PropType<
            (response: AxiosError<ApiResponseValue>, actions: SubmissionContext) => void
        >
    }
};

/** Internal — the events VqForm and useVqForm's form component share. */
export interface SubmitEvents {
    /** The request succeeded. */
    onSuccess?: (response: ApiResponse) => any;
    /**
     * The server answered with an error body: a 400 or 422, or a `@qnx/response` error (one
     * with an `errorCode`) at any other status, such as 401, 403, 404 or 409. Its field errors
     * are already shown. Logged to the console when nothing listens and the fields don't
     * show all of it. The axios error has the rest, such as `error.response?.status`.
     */
    onError?: (response: ApiResponse, error: AxiosError<ApiResponseValue>) => any;
    /**
     * Client-side validation failed, so nothing was sent. Gets vee-validate's
     * invalid-submission context: the `values`, the `errors` by field and the `results`.
     */
    onInvalid?: (context: InvalidSubmissionContext) => any;
    /**
     * The request failed without a usable error body (a network error, a 5xx without an
     * `errorCode`, a 400/422 with no body). Gets the error: an `AxiosError` when the
     * request was sent (check with `axios.isAxiosError`). What a 401 does, such as a
     * redirect to the login page, is the app's to set, in an axios interceptor. Logged to
     * the console when nothing listens for this event.
     */
    onRequestError?: (error: Error) => any;
}
export const submitEmits: EmitsOf<SubmitEvents> = {
    success: () => true,
    error: () => true,
    invalid: () => true,
    requestError: () => true
};

/** Props of the default slot of VqForm and of useVqForm's form component. */
export interface VqFormSlotProps<TValues extends GenericObject = any> {
    /** The form's current values. */
    values: TValues;
    /** The first error of each invalid field, by field name. */
    errors: FormContext<TValues>["errors"]["value"];
    /** vee-validate's form state: `valid`, `dirty`, `touched`, `pending`... */
    meta: FormContext<TValues>["meta"]["value"];
    /** The request is running. */
    loading: boolean;
}

/** What a template ref to VqForm holds, besides the component instance. */
export interface VqFormExposed<
    TValues extends GenericObject = any
> extends VqFormSlotProps<TValues> {
    /** Validates and submits the form, as its submit button does. */
    submit: () => Promise<void>;
    /** Validates every field and shows their errors. */
    validate: FormContext<TValues>["validate"];
    /** Restores the initial values (or the given ones) and clears the errors. */
    reset: FormContext<TValues>["resetForm"];
    /** Clears the errors shown, keeping the values. */
    resetValidation: () => void;
    setValues: FormContext<TValues>["setValues"];
    setFieldValue: FormContext<TValues>["setFieldValue"];
    setErrors: FormContext<TValues>["setErrors"];
}

/** Internal — the slots VqForm and useVqForm's form component share. */
export type VqFormSlots<TValues extends GenericObject = any> = {
    /** The form's fields and buttons. */
    default?: (props: VqFormSlotProps<TValues>) => VNodeChild;
};

/**
 * Internal — what VqForm and useVqForm's form component share: validation, the request, and
 * routing its outcome to the handler props or the events. It provides the form's id to the
 * buttons inside it, registers its state for `VqSubmitBtn`, sets what a template ref holds,
 * and returns the render function.
 */
export const useFormSubmit = <TValues extends GenericObject>(
    getFormId: () => string,
    form: FormContext<TValues>,
    // With the app's defaults: `defaults` are for the `<form>`, under its attrs.
    {
        props,
        defaults
    }: {
        props: Readonly<ExtractPropTypes<typeof submitProps>>;
        defaults: Readonly<Ref<Record<string, unknown>>>;
    },
    {
        attrs,
        emit,
        slots,
        expose
    }: SetupContext<typeof submitEmits, SlotsType<VqFormSlots<TValues>>>
) => {
    const { forms } = useFormStore();
    const reportError = useReportError("requestError");
    const reportUnshown = useReportError("error");
    const loading = ref(false);
    // The same form, keyed by plain field names: the server's field errors and the
    // handler props name fields as strings, not as paths of `TValues`.
    const byName = form as unknown as FormContext;

    provide(formIdKey, computed(getFormId));
    provide(
        formValidateOnKey,
        computed(() => props.validateOn)
    );
    // The event knows when it is over (phase 0), also when a listener of the app stops it.
    let resetEvent: Event | undefined;
    provide(formResettingKey, () => !!resetEvent?.eventPhase);
    const state = reactive({ busy: loading, disabled: computed(() => props.disabled) });
    onMounted(() => (forms[getFormId()] = state));
    watch(getFormId, (id, oldId) => {
        delete forms[oldId];
        forms[id] = state;
    });
    onBeforeUnmount(() => delete forms[getFormId()]);

    const onFailure = (failure: unknown, actions: SubmissionContext) => {
        // An interceptor can reject with anything; listeners get an Error either way.
        const response =
            failure instanceof Error ? failure : new Error(String(failure), { cause: failure });
        if (props.errorResponseHandler) {
            // Typed as axios rejects; the handler is the app's own reading of its API.
            props.errorResponseHandler(response as AxiosError<ApiResponseValue>, actions);
            return;
        }

        // readErrorResponse throws when there is no error body to read: no response, or
        // a status other than 400/422 without a `@qnx/response` error body.
        let error: ErrorResponse<ApiResponseValue>;
        try {
            error = readErrorResponse(response);
        } catch {
            reportError(response);
            emit("requestError", response);
            return;
        }

        if (isResponseBody(error.data)) {
            const apiResponse = toApiResponse(error.data);
            const errors = apiResponse.getErrors();
            actions.setErrors(errors);
            // A body without field errors, such as a 403's, or an error for a name no field
            // has (`tags.0`) is on screen only if the app puts it there.
            const names = Object.keys(errors);
            if (!names.length || names.some((name) => byName.isFieldValid(name))) {
                reportUnshown(response);
            }
            emit("error", apiResponse, response as AxiosError<ApiResponseValue>);
            return;
        }

        // A 400/422 without a JSON object body, such as an empty or a text one: nothing to
        // show on the fields, but the submit still failed, and without an event the form
        // would just do nothing.
        reportError(response);
        emit("requestError", response);
    };

    const onSubmit: SubmissionHandler<Record<string, unknown>> = (values, actions) => {
        // Pressing Enter in a field submits implicitly, even while the submit
        // button shows its loading state.
        if (loading.value || props.disabled) return;

        // Browsers drop the body of a GET, so its values go in the query, as a list's do.
        const isGet = /^get$/i.test(props.method);
        const url = isGet ? withQuery(props.action, values) : props.action;
        const data = props.formData ? objectToFormData(values) : values;

        loading.value = true;

        return useAsyncAxios<ApiResponseValue>(url, {
            method: props.method,
            ...(!isGet && { data })
        })
            .then(
                (response) => emit("success", toApiResponse(response)),
                (failure: unknown) => onFailure(failure, actions)
            )
            .finally(() => {
                loading.value = false;
            });
    };

    const submit = byName.handleSubmit(onSubmit, (context) => {
        emit("invalid", context);
    });

    // Getters, so the slot depends only on what it reads: `meta` and `errors` change with
    // nearly every keystroke, and reading them here would render the whole slot each time.
    const slotProps: VqFormSlotProps<TValues> = {
        values: form.values,
        get errors() {
            return form.errors.value;
        },
        get meta() {
            return form.meta.value;
        },
        get loading() {
            return loading.value;
        }
    };

    // Refs here are unwrapped on the template ref, like a component's own state. Its
    // type for consumers is `VqFormExposed`.
    expose({
        submit: () => submit(),
        validate: form.validate,
        reset: form.resetForm,
        // setErrors only touches the fields it is given, so name every one with an error.
        resetValidation: () =>
            byName.setErrors(
                Object.fromEntries(Object.keys(form.errors.value).map((key) => [key, undefined]))
            ),
        setValues: form.setValues,
        setFieldValue: form.setFieldValue,
        setErrors: form.setErrors,
        values: form.values,
        errors: form.errors,
        meta: form.meta,
        loading
    });

    // A Vuetify VForm, so `disabled` and `readonly` reach every Vuetify input inside it.
    // VForm's own reset empties its inputs, which the Vq* ones ignore; resetting the
    // vee-validate form afterwards restores their initial values.
    return () =>
        h(
            VForm,
            mergeProps(
                {
                    id: getFormId(),
                    disabled: props.disabled,
                    readonly: props.readonly,
                    onSubmit: submit,
                    onResetCapture: (event: Event) => (resetEvent = event),
                    onReset: () => form.resetForm()
                },
                defaults.value,
                attrs
            ),
            { default: () => slots.default?.(slotProps) }
        );
};
