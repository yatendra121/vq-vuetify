import { flushPromises } from "@vue/test-utils";

/**
 * Types into the focused input as a browser does, key by key: the date and time inputs act
 * on `beforeinput`, which `setValue` doesn't send.
 */
export const typeKeys = async (input: HTMLInputElement, keys: string) => {
    for (const data of keys) {
        const init = { data, inputType: "insertText", bubbles: true };
        if (input.dispatchEvent(new InputEvent("beforeinput", { ...init, cancelable: true }))) {
            input.setRangeText(data, input.selectionStart!, input.selectionEnd!, "end");
            input.dispatchEvent(new InputEvent("input", init));
        }
        await flushPromises();
    }
};
