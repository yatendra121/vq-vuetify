import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";

import { VqMessageQueue } from "../VqMessageQueue";
import { useMessageInstance } from "../../../composables/useMessageInstance";
import { resetVqLocale, setVqLocale } from "../../../config/locale";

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
        resetVqLocale();
    });

    const mountQueue = (attrs: Record<string, unknown> = {}, plugin = vuetify) =>
        mount(VqMessageQueue, { attrs, global: { plugins: [plugin, pinia] } });
    const actionButton = () =>
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn")).find((b) =>
            /Close|Next/.test(b.textContent ?? "")
        );

    it("shows a message pushed onto the store", async () => {
        mountQueue();
        useMessageInstance().success("Hello there");
        await flushPromises();

        expect(document.body.textContent).toContain("Hello there");
    });

    it("labels the action 'Close' when nothing is waiting", async () => {
        mountQueue();
        useMessageInstance().success("only");
        await flushPromises();

        expect(actionButton()?.textContent).toContain("Close");
    });

    it("labels the action 'Next (n)' with the number of messages waiting", async () => {
        mountQueue();
        const messages = useMessageInstance();
        messages.success("first");
        await flushPromises();
        messages.error("second");
        messages.error("third");
        await flushPromises();

        expect(document.body.textContent).toContain("first");
        expect(document.body.textContent).not.toContain("second");
        expect(actionButton()?.textContent).toContain("Next (2)");
    });

    it.each([
        ["close-text", { "close-text": "Got it" }, vuetify],
        ["closeText", { closeText: "Got it" }, vuetify],
        [
            "defaults.VqMessageQueue",
            {},
            createVuetify({ defaults: { VqMessageQueue: { closeText: "Got it" } } })
        ],
        [
            "defaults.VSnackbarQueue",
            {},
            createVuetify({ defaults: { VSnackbarQueue: { closeText: "Got it" } } })
        ]
    ])("labels the last message's action from %s, over the locale's", async (_, attrs, plugin) => {
        setVqLocale({ close: "Dismiss" });
        mountQueue(attrs, plugin);
        const messages = useMessageInstance();
        messages.success("first");
        await flushPromises();
        const labels = () =>
            Array.from(document.body.querySelectorAll(".v-btn"), (button) => button.textContent);
        expect(labels()).toEqual(["Got it"]);

        messages.success("second");
        await flushPromises();
        expect(labels()).toEqual(["Next (1)"]);
    });

    it("labels it with the locale's `close`", async () => {
        setVqLocale({ close: "Dismiss" });
        mountQueue();
        useMessageInstance().success("only");
        await flushPromises();
        expect(document.body.querySelector(".v-btn")?.textContent).toBe("Dismiss");
    });

    it.each([
        ["the closable attr", { closable: false }, vuetify],
        ["its defaults", {}, createVuetify({ defaults: { VqMessageQueue: { closable: false } } })]
    ])("has no action with closable false in %s", async (_, attrs, plugin) => {
        mountQueue(attrs, plugin);
        useMessageInstance().success("Saved");
        await flushPromises();
        expect(document.body.textContent).toContain("Saved");
        expect(document.body.querySelector(".v-btn")).toBeNull();
    });

    it("dismisses the message when the action is clicked", async () => {
        mountQueue();
        useMessageInstance().success("dismiss me");
        await flushPromises();

        actionButton()!.click();
        await flushPromises();

        expect(document.querySelector(".v-snackbar--active")).toBeNull();
    });

    it("shows the messages one after the other, in order and in their colours", async () => {
        // The queue shows the next message once the last one's transition has ended.
        mount(VqMessageQueue, {
            global: { plugins: [vuetify, pinia], stubs: { transition: false } }
        });
        const messages = useMessageInstance();
        for (const color of ["success", "info", "warning", "error"] as const)
            messages[color](`a ${color} message`);
        await flushPromises();

        const shown = () => document.body.querySelector<HTMLElement>(".v-snackbar--active");
        const expectShown = (text: string) =>
            vi.waitFor(() => expect(shown()?.textContent ?? "").toContain(text));
        const next = () => shown()!.querySelector<HTMLElement>(".v-btn")!.click();
        for (const color of ["success", "info", "warning", "error"]) {
            await expectShown(`a ${color} message`);
            expect(shown()!.querySelector(`.bg-${color}`)).not.toBeNull();
            // A message pushed while others wait stays behind them.
            if (color === "success") messages.info("the last one");
            next();
        }
        await expectShown("the last one");
        next();
        await flushPromises();
        expect(shown()).toBeNull();
    });
});
