import {
    computed,
    h,
    mergeProps,
    onBeforeUnmount,
    onMounted,
    watch,
    type PropType,
    type SetupContext,
    type VNodeChild
} from "vue";
import { VForm } from "vuetify/components";
import { ApiResponse, objectToFormData, readErrorResponse, useAsyncAxios } from "@qnx/composables";
import { isResponseBody, toApiResponse } from "../utils/apiResponse";
import { buildListQuery, withQuery } from "../utils/query";
import { useReportError } from "../utils/reportError";
import { useFormStore } from "../stores/form";
import { provideFormId, provideFormValidateOn } from "./context";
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
import type { HttpMethod } from "../types";

/** Internal — the submit props VqForm and useVqForm's form component share. */
export const submitProps = {
    /** URL the values are submitted to. */
    action: {
        type: String as PropType<string>,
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
    /** Handles a successful response instead of emitting `success`. */
    successResponseHandler: {
        type: Function as PropType<(response: ApiResponseValue, actions: SubmissionContext) => void>
    },
    /**
     * Handles a failed request instead of the default: showing 422 field errors and
     * emitting `error` or `requestError`.
     */
    errorResponseHandler: {
        type: Function as PropType<
            (response: AxiosError<ApiResponseValue>, actions: SubmissionContext) => void
        >
    }
};

export interface SubmitProps {
    action: string;
    method: HttpMethod;
    disabled: boolean;
    readonly: boolean;
    validateOn?: VqValidateOn;
    formData: boolean;
    successResponseHandler?: (response: ApiResponseValue, actions: SubmissionContext) => void;
    errorResponseHandler?: (
        response: AxiosError<ApiResponseValue>,
        actions: SubmissionContext
    ) => void;
}

export const submitEmits = {
    /** The request succeeded (and no `successResponseHandler` is set). */
    success: (_response: ApiResponse) => true,
    /**
     * The server answered with an error body: a 400 or 422, or a `@qnx/response` error (one
     * with an `errorCode`) at any other status, such as 401, 403, 404 or 409. Its field errors
     * are already shown. Logged to the console when nothing listens and the fields don't
     * show all of it.
     */
    error: (_response: ApiResponse) => true,
    /**
     * Client-side validation failed, so nothing was sent. Gets vee-validate's
     * invalid-submission context: the `values`, the `errors` by field and the `results`.
     */
    invalid: (_context: InvalidSubmissionContext) => true,
    /**
     * The request failed without a usable error body (a network error, a 5xx without an
     * `errorCode`, a 400/422 with no body). Gets the error: an `AxiosError` when the
     * request was sent (check with `axios.isAxiosError`). What a 401 does, such as a
     * redirect to the login page, is the app's to set, in an axios interceptor. Logged to
     * the console when nothing listens for this event.
     */
    requestError: (_error: Error) => true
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
export interface VqFormExposed<TValues extends GenericObject = any> {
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
    values: TValues;
    errors: FormContext<TValues>["errors"]["value"];
    meta: FormContext<TValues>["meta"]["value"];
    /** The request is running. */
    loading: boolean;
}

export interface SubmitEmit {
    (event: "success", response: ApiResponse): void;
    (event: "error", response: ApiResponse): void;
    (event: "invalid", context: InvalidSubmissionContext): void;
    (event: "requestError", error: Error): void;
}

/**
 * Internal — what VqForm and useVqForm's form component share. It registers the form's
 * busy state (for `VqSubmitBtn`), provides the form id to the buttons inside it, and
 * returns the `<form>`'s submit handler: validation, the request, the busy state, and
 * routing the outcome to the handler props or the events.
 */
export const useFormSubmit = <TValues extends GenericObject>(
    getFormId: () => string,
    props: SubmitProps,
    emit: SubmitEmit,
    form: FormContext<TValues>
) => {
    const formStore = useFormStore();
    const reportError = useReportError("requestError");
    const reportUnshown = useReportError("error");
    const loading = computed(() => !!formStore.forms[getFormId()]?.busy);
    // The same form, keyed by plain field names: the server's field errors and the
    // handler props name fields as strings, not as paths of `TValues`.
    const byName = form as unknown as FormContext;

    provideFormId(computed(getFormId));
    provideFormValidateOn(computed(() => props.validateOn));
    onMounted(() => formStore.addForm(getFormId(), props.disabled));
    watch(getFormId, (newId, oldId) => {
        formStore.removeForm(oldId);
        formStore.addForm(newId, props.disabled);
    });
    watch(
        () => props.disabled,
        (val) => formStore.changeDisabled(getFormId(), val)
    );
    onBeforeUnmount(() => formStore.removeForm(getFormId()));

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
            emit("error", apiResponse);
            return;
        }

        // A 400/422 without a JSON object body, such as an empty or a text one: nothing to
        // show on the fields, but the submit still failed, and without an event the form
        // would just do nothing.
        reportError(response);
        emit("requestError", response);
    };

    const onSubmit: SubmissionHandler<Record<string, unknown>> = (values, actions) => {
        const formId = getFormId();

        // Pressing Enter in a field submits implicitly, even while the submit
        // button shows its loading state.
        if (formStore.forms[formId]?.busy || props.disabled) return;

        // Browsers drop the body of a GET, so its values go in the query, as a list's do.
        const isGet = /^get$/i.test(props.method);
        const url = isGet ? withQuery(props.action, buildListQuery(values)) : props.action;
        const data = props.formData ? objectToFormData(values) : values;

        formStore.changeBusy(formId, true);

        return useAsyncAxios<ApiResponseValue>(url, {
            method: props.method,
            ...(!isGet && { data })
        })
            .then(
                (response) => {
                    if (props.successResponseHandler) {
                        props.successResponseHandler(response, actions);
                        return;
                    }
                    emit("success", toApiResponse(response));
                },
                (failure: unknown) => onFailure(failure, actions)
            )
            .finally(() => {
                formStore.changeBusy(formId, false);
            });
    };

    const submit = byName.handleSubmit(onSubmit, (context) => {
        emit("invalid", context);
    });

    // Getters, so the slot depends only on what it reads: `meta` and `errors` change with
    // nearly every keystroke, and reading them here would render the whole slot each time.
    const slotProps = (): VqFormSlotProps<TValues> => ({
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
    });

    // Refs here are unwrapped on the template ref, like a component's own state. Its
    // type for consumers is `VqFormExposed`.
    const exposed: Record<string, unknown> = {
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
    };

    /**
     * Renders the form: a Vuetify VForm, so `disabled` and `readonly` reach every Vuetify
     * input inside it. VForm's own reset empties its inputs; resetting the vee-validate
     * form afterwards restores the initial values instead.
     */
    const render = (
        attrs: SetupContext["attrs"],
        slots: { default?: (props: VqFormSlotProps<TValues>) => VNodeChild }
    ) =>
        h(
            VForm,
            mergeProps(
                {
                    id: getFormId(),
                    disabled: props.disabled,
                    readonly: props.readonly,
                    onSubmit: submit,
                    onReset: () => form.resetForm()
                },
                attrs
            ),
            { default: () => slots.default?.(slotProps()) }
        );

    return { submit, slotProps, exposed, render };
};
