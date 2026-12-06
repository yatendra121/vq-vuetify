import {
    computed,
    h,
    mergeProps,
    onBeforeUnmount,
    onMounted,
    watch,
    type PropType,
    type SetupContext
} from "vue";
import { VForm } from "vuetify/components";
import { readErrorResponse } from "@qnx/composables/axios";
import { ApiResponse, objectToFormData } from "@qnx/composables";
import { isResponseBody, toApiResponse } from "../utils/apiResponse";
import { useFormStore } from "../stores/form";
import { useRequest } from "./useRequest";
import { provideFormId, provideFormValidateOn } from "./context";
import type { VqValidateOn } from "./useVqField";

import type { FormContext, SubmissionContext, SubmissionHandler } from "vee-validate";
import type { AxiosError } from "axios";
import type { ApiResponseValue } from "@qnx/composables";
import type { ErrorResponse } from "@qnx/composables/axios";
import type { HttpMethod } from "../types";

/** Internal — the submit props VqForm and useVqForm's form component share. */
export const submitProps = {
    /** URL the values are submitted to. */
    action: {
        type: String as PropType<string>,
        required: true as const
    },
    /** HTTP method of the request. */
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

// Success and error carry an ApiResponse. The other two keep untyped payloads:
// typing them `unknown` would break handlers such as `(e) => e.message`.
export const submitEmits = {
    /** The request succeeded (and no `successResponseHandler` is set). */
    success: (_response: ApiResponse) => true,
    /**
     * The server answered with an error body: a 400 or 422, or a `@qnx/response` error (one
     * with an `errorCode`) at any other status, such as 401, 403, 404 or 409. Its field errors
     * are already shown.
     */
    error: (_response: ApiResponse) => true,
    /** Client-side validation failed, so nothing was sent. Gets vee-validate's invalid-submission context. */
    invalid: null,
    /**
     * The request failed without a usable error body (a network error, a 5xx without an
     * `errorCode`, a 400/422 with no body). Gets the AxiosError. What a 401 does, such as
     * a redirect to the login page, is the app's to set, in an axios interceptor.
     */
    requestError: null
};

/** Props of the default slot of VqForm and of useVqForm's form component. */
export interface VqFormSlotProps<TValues = any> {
    /** The form's current values. */
    values: TValues;
    /** The first error of each invalid field, by field name. */
    errors: Partial<Record<string, string>>;
    /** vee-validate's form state: `valid`, `dirty`, `touched`, `pending`... */
    meta: FormContext<any>["meta"]["value"];
    /** The request is running. */
    loading: boolean;
}

/** What a template ref to VqForm holds, besides the component instance. */
export interface VqFormExposed<TValues = any> {
    /** Validates and submits the form, as its submit button does. */
    submit: () => Promise<void>;
    /** Validates every field and shows their errors. */
    validate: FormContext<any>["validate"];
    /** Restores the initial values (or the given ones) and clears the errors. */
    reset: FormContext<any>["resetForm"];
    /** Clears the errors shown, keeping the values. */
    resetValidation: () => void;
    setValues: FormContext<any>["setValues"];
    setFieldValue: FormContext<any>["setFieldValue"];
    setErrors: FormContext<any>["setErrors"];
    values: TValues;
    errors: Partial<Record<string, string>>;
    meta: FormContext<any>["meta"]["value"];
    /** The request is running. */
    loading: boolean;
}

export interface SubmitEmit {
    (event: "success", response: ApiResponse): void;
    (event: "error", response: ApiResponse): void;
    (event: "invalid", payload: unknown): void;
    (event: "requestError", payload: unknown): void;
}

/**
 * Internal — what VqForm and useVqForm's form component share. It registers the form's
 * busy state (for `VqSubmitBtn`), provides the form id to the buttons inside it, and
 * returns the `<form>`'s submit handler: validation, the request, the busy state, and
 * routing the outcome to the handler props or the events.
 */
export const useFormSubmit = (
    getFormId: () => string,
    props: SubmitProps,
    emit: SubmitEmit,
    form: FormContext<any>
) => {
    const formStore = useFormStore();
    const request = useRequest();
    const loading = computed(() => !!formStore.forms[getFormId()]?.busy);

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
            emit("requestError", response);
            return;
        }

        if (isResponseBody(error.data)) {
            const apiResponse = toApiResponse(error.data);
            actions.setErrors(apiResponse.getErrors());
            emit("error", apiResponse);
            return;
        }

        // A 400/422 without a JSON object body, such as an empty or a text one: nothing to show on the fields, but the submit
        // still failed, and without an event the form would just do nothing.
        emit("requestError", response);
    };

    const onSubmit: SubmissionHandler<Record<string, unknown>> = (values, actions) => {
        const formId = getFormId();

        // Pressing Enter in a field submits implicitly, even while the submit
        // button shows its loading state.
        if (formStore.forms[formId]?.busy || props.disabled) return;

        const postData = props.formData ? objectToFormData(values) : values;

        formStore.changeBusy(formId, true);

        return request<ApiResponseValue>(props.action, {
            method: props.method,
            data: postData
        })
            .then(
                (response) => {
                    if (props.successResponseHandler) {
                        props.successResponseHandler(response, actions);
                        return;
                    }
                    emit("success", toApiResponse(response));
                },
                (response: AxiosError<ApiResponseValue>) => onFailure(response, actions)
            )
            .finally(() => {
                formStore.changeBusy(formId, false);
            });
    };

    const submit = form.handleSubmit(onSubmit, (context) => {
        emit("invalid", context);
    });

    const slotProps = (): VqFormSlotProps => ({
        values: form.values,
        errors: form.errors.value,
        meta: form.meta.value,
        loading: loading.value
    });

    // Refs here are unwrapped on the template ref, like a component's own state.
    const exposed = {
        submit: () => submit(),
        validate: form.validate,
        reset: form.resetForm,
        // setErrors only touches the fields it is given, so name every one with an error.
        resetValidation: () =>
            form.setErrors(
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
    const render = (attrs: SetupContext["attrs"], slots: SetupContext["slots"]) =>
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
