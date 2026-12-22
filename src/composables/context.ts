import { useId, type InjectionKey, type Ref } from "vue";

// Internal — what components share through provide/inject. The keys stay plain
// strings, as before, so code that already injects "formId" or "tableListId" keeps working.

/** Shared by VqList with VqListLoadMoreBtn. */
interface VqListContext {
    loading: Readonly<Ref<boolean>>;
    finished: Readonly<Ref<boolean>>;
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

const key = <T>(name: string) => name as unknown as InjectionKey<T>;
/** The form's `validate-on`, for its fields. */
export const formValidateOnKey = key<Readonly<Ref<string | undefined>>>("vqFormValidateOn");
/** Whether a `reset` event of the form is being handled, such as from a `type="reset"` button. */
export const formResettingKey = key<() => boolean>("vqFormResetting");
/** The id of the enclosing form. */
export const formIdKey = key<Readonly<Ref<string | undefined>>>("formId");
/** The id of the enclosing VqDataTable or VqList. */
export const tableListIdKey = key<Readonly<Ref<string>>>("tableListId");
/** The number of the enclosing row of VqDataTable's `item` slot. */
export const rowNumberKey = key<Readonly<Ref<number>>>("vqRowNumber");
export const vqListKey = key<VqListContext>("vqList");

let fallbackId = 0;
/**
 * Internal — an id for a component given none. `useId` keeps it the same between server
 * and client render; outside a component (no instance) it falls back to a counter. `useId`
 * returns "" there, not undefined.
 */
export const useAutoId = (prefix: string) => `${prefix}-${useId() || ++fallbackId}`;
