import { VBtn } from "vuetify/components";
import type { VNodeChild } from "vue";
import { useVqText } from "../config/locale";

/** Props of the `error` slot of `VqDataTable` and `VqList`. */
export interface VqLoadErrorSlotProps {
    /** What the failed request threw, usually an AxiosError. */
    error: unknown;
    /** Loads the failed page again. */
    retry: () => void;
    /** For a button: `<v-btn v-bind="props">`, as VInfiniteScroll's `error` slot gives. */
    props: { onClick: () => void };
}

/**
 * Internal — what VqDataTable, VqList and VqAutocomplete show when a page fails to load: the `error` slot,
 * else the request-failed message and a retry button. Call `useVqText()` in setup.
 */
export const renderLoadError = (
    text: ReturnType<typeof useVqText>,
    slot: ((props: VqLoadErrorSlotProps) => VNodeChild) | undefined,
    error: unknown,
    retry: () => void
): VNodeChild => {
    const props = { error, retry, props: { onClick: retry } };
    if (slot) return slot(props);
    return (
        <div class="d-flex flex-column align-center ga-2 pa-4 text-center" role="alert">
            <div class="text-error">{text("requestErrorMessage")}</div>
            <VBtn variant="outlined" size="small" text={text("retry")} {...props.props} />
        </div>
    );
};
