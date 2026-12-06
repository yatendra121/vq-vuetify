import { onBeforeUnmount, type Ref } from "vue";
import { useAsyncAxios } from "@qnx/composables/axios";
import { buildListQuery } from "../utils/query";
import { readListPage, type ListPage } from "../utils/listPage";
import { isAbortError } from "../utils/abort";

/**
 * Internal — fetches pages for VqList / VqDataTable / VqAutocomplete. A new request aborts
 * the one in flight, and only the latest request turns `loading` off, so a superseded
 * request can't hide the spinner early. Requests are aborted on unmount.
 *
 * `fetchPage` resolves to the page, or to `undefined` when the request was aborted or
 * failed. A failure is logged and passed to `onError`; an abort is silent.
 */
export const useListFetch = (loading: Ref<boolean>, onError: (error: unknown) => void) => {
    let current: AbortController | undefined;
    const abort = () => current?.abort();
    onBeforeUnmount(abort);

    const fetchPage = async <T = unknown>(
        action: string,
        params: Record<string, unknown> = {},
        method?: string
    ): Promise<ListPage<T> | undefined> => {
        abort();
        const controller = new AbortController();
        current = controller;

        const query = buildListQuery(params);
        loading.value = true;
        try {
            const body = await useAsyncAxios(query ? `${action}?${query}` : action, {
                method,
                signal: controller.signal
            });
            return readListPage<T>(body);
        } catch (e) {
            if (isAbortError(e)) return undefined;
            console.error(e);
            onError(e);
            return undefined;
        } finally {
            if (current === controller) loading.value = false;
        }
    };

    return { fetchPage, abort };
};
