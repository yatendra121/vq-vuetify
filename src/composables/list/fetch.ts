import { onBeforeUnmount, type Ref } from "vue";
import { useAsyncAxios } from "@qnx/composables/axios";
import { buildListQuery } from "./query";
import { readListPage } from "./response";

/**
 * Internal — an aborted request rejects with a CanceledError. That is expected (a newer
 * request superseded it, or the component unmounted) and must not surface as an error.
 */
export const isAbortError = (e: unknown) => (e as { name?: string } | null)?.name === "CanceledError";

/**
 * Internal — fetches pages for VqList / VqDataTable / VqAutocomplete. A new request aborts
 * the one in flight, and only the latest request turns `loading` off, so a superseded
 * request can't hide the spinner early. Requests are aborted on unmount.
 */
export const useListFetch = (loading: Ref<boolean>) => {
    let current: AbortController | undefined;
    const abort = () => current?.abort();
    onBeforeUnmount(abort);

    const fetchPage = async <T = unknown>(
        action: string,
        params: Record<string, unknown> = {},
        method?: string
    ) => {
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
        } finally {
            if (current === controller) loading.value = false;
        }
    };

    return { fetchPage, abort };
};
