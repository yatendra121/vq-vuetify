import { inject, provide, useId, type Ref } from "vue";

// Internal — what components share through provide/inject. The keys stay plain
// strings, as before, so code that already injects "formId" or "tableListId" keeps working.

/** Shared by VqList with VqListLoadMoreBtn. */
export interface VqListContext {
    loading: Readonly<Ref<boolean>>;
    finished: Readonly<Ref<boolean>>;
    tableListId: string;
    loadMore: () => Promise<VqListLoadStatus>;
    /**
     * Counts a VqListLoadMoreBtn the app placed in the list, so the list leaves out its
     * own button while there is one. Returns the call that uncounts it.
     */
    addLoadMoreBtn: () => () => void;
}

/**
 * What `loadMore()` reports once the page is in: `"ok"` (more to load), `"empty"` (every
 * item is loaded) or `"error"` (the request failed). The statuses `VInfiniteScroll`'s
 * `done` takes.
 */
export type VqListLoadStatus = "ok" | "empty" | "error";

export const provideFormValidateOn = (validateOn: Readonly<Ref<string | undefined>>) =>
    provide("vqFormValidateOn", validateOn);
export const injectFormValidateOn = () =>
    inject<Readonly<Ref<string | undefined>> | undefined>("vqFormValidateOn", undefined);

export const provideFormId = (id: Readonly<Ref<string>>) => provide("formId", id);
export const injectFormId = () =>
    inject<Readonly<Ref<string | undefined>> | undefined>("formId", undefined);

export const provideTableListId = (id: Readonly<Ref<string>>) => provide("tableListId", id);
export const injectTableListId = () =>
    inject<Readonly<Ref<string>> | undefined>("tableListId", undefined);

export const provideVqList = (context: VqListContext) => provide("vqList", context);
export const injectVqList = () => inject<VqListContext | undefined>("vqList", undefined);

let fallbackId = 0;
/**
 * Internal — an id for a component given none. `useId` keeps it the same between server
 * and client render; outside a component (no instance) it falls back to a counter. `useId`
 * returns "" there, not undefined.
 */
export const useAutoId = (prefix: string) => `${prefix}-${useId() || ++fallbackId}`;
