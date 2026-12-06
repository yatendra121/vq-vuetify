import { computed, onBeforeUnmount, onMounted, watch, type PropType } from "vue";
import { readErrorResponse, useAsyncAxios } from "@qnx/composables/axios";
import { ApiResponse, objectToFormData } from "@qnx/composables";
import { useFormStore } from "../stores/form";
import { provideFormId } from "./context";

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

export interface SubmitProps {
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
export const submitEmits = {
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

export interface SubmitEmit {
    (event: "submittedSuccess", response: ApiResponse): void;
    (event: "submittedError", response: ApiResponse): void;
    (event: "submittedClientError", payload: unknown): void;
    (event: "submittedRequestError", payload: unknown): void;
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
    handleSubmit: FormContext<any>["handleSubmit"]
) => {
    const formStore = useFormStore();

    provideFormId(computed(getFormId));
    onMounted(() => formStore.addForm(getFormId()));
    watch(getFormId, (newId, oldId) => {
        formStore.removeForm(oldId);
        formStore.addForm(newId);
    });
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

    const onSubmit: SubmissionHandler<Record<string, unknown>> = (values, actions) => {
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
