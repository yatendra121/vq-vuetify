import { VBtn } from "vuetify/components";
import type { Slot, VNodeChild } from "vue";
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
 * `button` are the `VBtn` defaults the app set inside the component's own. One for every button
 * of the app doesn't change the shape: a `flat` one without a colour looks like plain text here.
 */
export const renderLoadError = (
    text: ReturnType<typeof useVqText>,
    slot: Slot | undefined,
    error: unknown,
    retry: () => void,
    button: Record<string, any>
): VNodeChild => {
    const props: VqLoadErrorSlotProps = { error, retry, props: { onClick: retry } };
    if (slot) return slot(props);
    return (
        <div class="d-flex flex-column align-center ga-2 pa-4 text-center" role="alert">
            <div class="text-error">{text("requestErrorMessage")}</div>
            <VBtn
                variant={button.variant ?? "outlined"}
                size={button.size ?? "small"}
                text={text("retry")}
                {...props.props}
            />
        </div>
    );
};
