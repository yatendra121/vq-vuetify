import { useMessageStore } from "../stores/message";

/**
 * Returns `success`, `info`, `warning` and `error`, which show a snackbar message in that
 * colour through `VqMessageQueue`.
 *
 * Call it where an active Pinia is available, such as in `setup`. The store is resolved
 * per call, not cached in the module, so it belongs to the right app under SSR, in tests
 * and with several apps on a page.
 */
export const useMessageInstance = () => {
    const messageStore = useMessageStore();
    const show = (color: string) => (message: string) => messageStore.addMessage({ message, color });
    return {
        success: show("success"),
        info: show("info"),
        warning: show("warning"),
        error: show("error")
    };
};
