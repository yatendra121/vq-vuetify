import { inject, provide, type Ref } from "vue";

// Internal — what components share through provide/inject. The keys stay plain
// strings, as before, so code that already injects "formId" or "tableListId" keeps working.

/** Shared by VqList with VqListLoadMoreBtn. */
export interface VqListContext {
    loading: Readonly<Ref<boolean>>;
    finished: Readonly<Ref<boolean>>;
    tableListId: string;
    loadMore: () => void;
}

export const provideFormId = (id: Readonly<Ref<string>>) => provide("formId", id);
export const injectFormId = () =>
    inject<Readonly<Ref<string | undefined>> | undefined>("formId", undefined);

export const provideTableListId = (id: Readonly<Ref<string>>) => provide("tableListId", id);

export const provideVqList = (context: VqListContext) => provide("vqList", context);
export const injectVqList = () => inject<VqListContext | undefined>("vqList", undefined);
