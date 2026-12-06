import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";

import { VqMessageQueue } from "../MessageQueue";
import { useMessageStore } from "../../../store/reactivity/message";

// VqMessageQueue feeds the message store to Vuetify's VSnackbarQueue, which shows one
// message at a time. Snackbar content teleports to document.body.
describe("VqMessageQueue", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    const mountQueue = () => mount(VqMessageQueue, { global: { plugins: [vuetify, pinia] } });
    const actionButton = () =>
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn")).find((b) =>
            /Close|Next/.test(b.textContent ?? "")
        );

    it("shows a message pushed onto the store", async () => {
        mountQueue();
        useMessageStore().addMessage({ message: "Hello there", color: "success" });
        await flushPromises();

        expect(document.body.textContent).toContain("Hello there");
    });

    it("labels the action 'Close' when nothing is waiting", async () => {
        mountQueue();
        useMessageStore().addMessage({ message: "only", color: "success" });
        await flushPromises();

        expect(actionButton()?.textContent).toContain("Close");
    });

    it("labels the action 'Next(n)' with the number of messages waiting", async () => {
        mountQueue();
        const store = useMessageStore();
        store.addMessage({ message: "first", color: "success" });
        await flushPromises();
        store.addMessage({ message: "second", color: "error" });
        store.addMessage({ message: "third", color: "error" });
        await flushPromises();

        expect(document.body.textContent).toContain("first");
        expect(document.body.textContent).not.toContain("second");
        expect(actionButton()?.textContent).toContain("Next(2)");
    });

    it("takes a shown message out of the store", async () => {
        mountQueue();
        const store = useMessageStore();
        store.addMessage({ message: "shown", color: "success" });
        await flushPromises();

        expect(store.items).toHaveLength(0);
    });

    it("dismisses the message when the action is clicked", async () => {
        mountQueue();
        useMessageStore().addMessage({ message: "dismiss me", color: "success" });
        await flushPromises();

        actionButton()!.click();
        await flushPromises();

        expect(document.querySelector(".v-snackbar--active")).toBeNull();
    });

    it("removes a message by id, and ignores an id that is already gone", () => {
        const store = useMessageStore();
        store.addMessage({ message: "a", color: "success" });
        store.addMessage({ message: "b", color: "success" });
        const [first, second] = store.items;

        store.removeMessage(second.id);
        store.removeMessage(second.id);
        expect(store.items.map((item) => item.id)).toEqual([first.id]);

        store.removeMessage();
        expect(store.items).toHaveLength(0);
    });
});
