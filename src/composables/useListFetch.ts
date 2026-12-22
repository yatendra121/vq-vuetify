import { onBeforeUnmount, ref, shallowRef } from "vue";
import { objectToQueryString, useAsyncAxios } from "@qnx/composables";
import { withQuery } from "../utils/query";
import { readListPage, type ListPage } from "../utils/listPage";
import { isAbortError } from "../utils/abort";
import { useReportError } from "../utils/reportError";

/**
 * Internal — fetches pages for VqList / VqDataTable / VqAutocomplete. A new request aborts
 * the one in flight, and only the latest request turns `loading` off, so a superseded
 * request can't hide the spinner early. Requests are aborted on unmount.
 *
 * `fetchPage` passes the page to `apply`, which runs before `loading` turns off, so the new
 * rows and the end of the loading state render together, in one update. Nothing is applied
 * when the request was aborted or failed; a failure sets `error` until a page loads and is
 * passed to `onError`, which emits the component's `error` event. It is logged when nothing
 * listens for that event. An abort is silent. It resolves to whether the page was applied.
 */
export const useListFetch = (onError: (error: unknown) => void) => {
    const loading = ref(false);
    const error = shallowRef<unknown>();
    const reportError = useReportError("error");
    let current: AbortController | undefined;
    const abort = () => current?.abort();
    onBeforeUnmount(abort);

    const fetchPage = async <T = unknown>(
        request: { action: string; params?: Record<string, unknown>; method?: string },
        apply: (page: ListPage<T>) => void
    ): Promise<boolean> => {
        abort();
        const controller = new AbortController();
        current = controller;

        const { action, params = {}, method } = request;
        loading.value = true;
        try {
            const body = await useAsyncAxios(withQuery(action, objectToQueryString(params)), {
                method,
                signal: controller.signal
            });
            error.value = undefined;
            apply(readListPage<T>(body));
            return true;
        } catch (e) {
            if (!isAbortError(e)) {
                error.value = e;
                reportError(e);
                onError(e);
            }
            return false;
        } finally {
            if (current === controller) loading.value = false;
        }
    };

    return { loading, error, fetchPage, abort };
};
