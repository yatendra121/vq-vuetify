import { hasInjectionContext, inject } from "vue";
import { axiosInstanceKey, useAsyncAxios, type RequestConfig } from "@qnx/composables/axios";

/**
 * Internal — returns a function that sends a request and resolves with the response body,
 * as `useAsyncAxios` does, through the axios instance the app or a parent component
 * provided (`provideAxiosInstance`, or `provide(axiosInstanceKey, instance)`).
 *
 * Call it in `setup`. `useAsyncAxios` finds a provided instance only where `inject()`
 * works, and the components send their requests later, from watchers and click handlers,
 * where it would fall back to the global instance. Without a provided instance this sends
 * through `useAsyncAxios`, so a `setAxiosInstance` made after setup still applies.
 */
export const useRequest = () => {
    const provided = hasInjectionContext() ? inject(axiosInstanceKey, undefined) : undefined;
    return <T = unknown>(url: string, config?: RequestConfig): Promise<T> =>
        provided
            ? provided<T>(url, config).then((response) => response.data)
            : useAsyncAxios<T>(url, config);
};
