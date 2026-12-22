import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from "vue";
import { useAsyncAxios } from "@qnx/composables";
import { buildListQuery, withQuery } from "../utils/query";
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
 * when the request was aborted or failed; a failure is passed to `onError`, which emits
 * the component's `error` event, and logged when nothing listens for that event. An abort
 * is silent. It resolves to whether the page was applied.
 */
export const useListFetch = (loading: Ref<boolean>, onError: (error: unknown) => void) => {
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
            const body = await useAsyncAxios(withQuery(action, buildListQuery(params)), {
                method,
                signal: controller.signal
            });
            apply(readListPage<T>(body));
            return true;
        } catch (e) {
            if (!isAbortError(e)) {
                reportError(e);
                onError(e);
            }
            return false;
        } finally {
            if (current === controller) loading.value = false;
        }
    };

    return { fetchPage, abort };
};

/**
 * Internal — runs `load` once per tick, however many triggers asked for it (a filter
 * change, a sort and a page reset arriving together send one request), and not before
 * mount: the first load waits for the mount, so a `VqTableFilter` placed after the list
 * has registered its values by then.
 */
export const useQueuedLoad = (load: () => Promise<void>) => {
    let mounted = false;
    let unmounted = false;
    let queued: Promise<void> | undefined;
    let loadedOnMount!: () => void;
    // What a request made before mount waits for: the load the mount sends.
    const firstLoad = new Promise<void>((resolve) => (loadedOnMount = resolve));
    const request = (): Promise<void> => {
        if (unmounted) return Promise.resolve();
        if (!mounted) return firstLoad;
        return (queued ??= nextTick().then(() => {
            queued = undefined;
            // Asked for in the tick the list unmounted: nothing would abort this request.
            return unmounted ? undefined : load();
        }));
    };
    onMounted(() => {
        mounted = true;
        request().then(loadedOnMount);
    });
    onBeforeUnmount(() => {
        unmounted = true;
        // A caller still waiting for the first load stops waiting.
        loadedOnMount();
    });
    return { request, isMounted: () => mounted && !unmounted };
};

/**
 * Internal — calls `onChange` when the `params` prop changes its content. An inline
 * `:params="{ ... }"` is a new object on every parent render, so identity says nothing.
 */
export const watchParams = (
    params: () => Record<string, unknown> | undefined,
    onChange: () => void
) =>
    watch(
        () => JSON.stringify(params() ?? {}),
        () => onChange()
    );
