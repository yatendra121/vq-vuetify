import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from "vue";
import { useRequest } from "./useRequest";
import { buildListQuery } from "../utils/query";
import { readListPage, type ListPage } from "../utils/listPage";
import { isAbortError } from "../utils/abort";

/**
 * Internal — fetches pages for VqList / VqDataTable / VqAutocomplete. A new request aborts
 * the one in flight, and only the latest request turns `loading` off, so a superseded
 * request can't hide the spinner early. Requests are aborted on unmount.
 *
 * `fetchPage` resolves to the page, or to `undefined` when the request was aborted or
 * failed. A failure is logged and passed to `onError`; an abort is silent. Call it in
 * `setup`, where it finds the axios instance the app provided.
 */
export const useListFetch = (loading: Ref<boolean>, onError: (error: unknown) => void) => {
    const request = useRequest();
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
            const body = await request(query ? `${action}?${query}` : action, {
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
