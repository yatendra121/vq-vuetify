import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { VDialog } from "vuetify/components";

// Mock only the request. `@qnx/composables` (ApiResponse, used by the confirm
// handler) and readErrorResponse stay real.
vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { useMessageStore } from "../../../stores/message";
import { VqDataTable } from "../VqDataTable";
import { VqDataTableItemAction } from "../VqDataTableItemAction";
import { httpError } from "../../../__tests__/httpError";

// The row-action button opens a teleported confirmation dialog; confirming it
// issues `${action}/${itemId}` via useAsyncAxios and (on success) reloads the
// owning filter + flashes a success message.
describe("VqDataTableItemAction", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeAll(() => {
        // The message singleton captures the active store on first construction,
        // so keep one stable pinia for the whole file.
        pinia = createPinia();
        setActivePinia(pinia);
    });

    beforeEach(() => {
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    const mountAction = (props: Record<string, unknown> = {}) =>
        mount(VqDataTableItemAction, {
            props: { listId: "users", action: "users/delete", itemId: "7", ...props },
            global: { plugins: [vuetify, pinia] }
        });

    const lastMessage = () => useMessageStore().items.at(-1)?.text;

    /** A table for the action to reload: its later requests, and its selection. */
    const mountTable = async (id = "users") => {
        vi.mocked(useAsyncAxios).mockResolvedValueOnce({ data: [{ id: 7 }], total: 1 } as never);
        const table = mount(VqDataTable, {
            props: { id, action: `list-of-${id}`, modelValue: [7, 8] },
            global: { plugins: [vuetify, pinia] }
        });
        await flushPromises();
        vi.mocked(useAsyncAxios).mockClear();
        return {
            table,
            reloads: () =>
                vi
                    .mocked(useAsyncAxios)
                    .mock.calls.filter(([url]) => String(url).startsWith(`list-of-${id}?`)).length
        };
    };

    it("sizes its dialog at 400px, which dialog-props changes", () => {
        expect(mountAction().findComponent(VDialog).props("maxWidth")).toBe(400);
        const wrapper = mountAction({ dialogProps: { maxWidth: 600, scrim: false } });
        expect(wrapper.findComponent(VDialog).props()).toMatchObject({
            maxWidth: 600,
            scrim: false
        });
        wrapper.unmount();
    });

    it("renders the row-action trigger button", () => {
        const wrapper = mountAction();
        expect(wrapper.find(".v-btn").exists()).toBe(true);
        wrapper.unmount();
    });

    it("draws its delete icon as an SVG under the default mdi font icon set", () => {
        const wrapper = mountAction();
        expect(wrapper.find(".v-btn svg path").exists()).toBe(true);
        wrapper.unmount();
    });

    it("is 36px (comfortable), so it doesn't make a compact table row taller", () => {
        const wrapper = mountAction();
        expect(wrapper.find(".v-btn").classes()).toContain("v-btn--density-comfortable");
        wrapper.unmount();
    });

    it("puts attrs on the trigger button without a Vue warning", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const wrapper = mount(VqDataTableItemAction, {
            props: { listId: "users", action: "users/delete", itemId: "7" },
            attrs: { class: "my-action" },
            global: { plugins: [vuetify, pinia] }
        });

        expect(wrapper.find(".v-btn").classes()).toContain("my-action");
        expect(warn.mock.calls.flat().join(" ")).not.toContain("Extraneous");
        warn.mockRestore();
        wrapper.unmount();
    });

    it("opens the confirmation dialog when the trigger is clicked", async () => {
        const wrapper = mountAction();
        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();

        // VDialog teleports its content to the overlay container in document.body.
        expect(document.body.textContent).toContain("Confirmation");
        expect(document.body.textContent).toContain("Confirm");
        wrapper.unmount();
    });

    it("shows its tooltip, calls the app's click listener, and doesn't click its row", async () => {
        const onClick = vi.fn();
        const onRowClick = vi.fn();
        const wrapper = mount(
            () => (
                <div onClick={onRowClick}>
                    <VqDataTableItemAction action="users" itemId="7" {...{ onClick }} />
                </div>
            ),
            { global: { plugins: [vuetify, pinia] }, attachTo: document.body }
        );
        const button = wrapper.find(".v-btn");
        expect(button.attributes("aria-haspopup")).toBe("dialog");
        await button.trigger("mouseenter");
        await vi.waitFor(() =>
            expect(document.querySelector(".v-tooltip .v-overlay__content")?.textContent).toBe(
                "Delete"
            )
        );
        await button.trigger("click");
        await flushPromises();
        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onRowClick).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it("requests `${action}/${itemId}` with the configured method on confirm", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ message: "Deleted" } as never);

        const wrapper = mountAction({ method: "DELETE" });
        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();

        const confirmBtn = Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn")).find(
            (b) => b.textContent?.trim() === "Confirm"
        );
        expect(confirmBtn).toBeTruthy();

        confirmBtn!.click();
        await flushPromises();

        expect(useAsyncAxios).toHaveBeenCalledTimes(1);
        const [calledAction, config] = vi.mocked(useAsyncAxios).mock.calls[0];
        expect(calledAction).toBe("users/delete/7");
        expect(config).toMatchObject({ method: "DELETE" });
        expect(lastMessage()).toBe("Deleted");
        wrapper.unmount();
    });

    it("encodes the item id as one path segment", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({} as never);
        const wrapper = mountAction({ itemId: "a/b?c" });
        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
            .find((b) => b.textContent?.trim() === "Confirm")!
            .click();
        await flushPromises();
        expect(vi.mocked(useAsyncAxios).mock.calls[0][0]).toBe("users/delete/a%2Fb%3Fc");
        wrapper.unmount();
    });

    const confirm = async (wrapper: ReturnType<typeof mountAction>) => {
        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
            .find((b) => b.textContent?.trim() === "Confirm")!
            .click();
        await flushPromises();
    };

    it.each([
        [409, { errorCode: "conflict", error: "User has orders" }],
        [422, { message: "User has orders" }]
    ])("shows the server's message from a %i with %j", async (status, body) => {
        vi.mocked(useAsyncAxios).mockRejectedValue(httpError(status, body) as never);
        const wrapper = mountAction();
        await confirm(wrapper);

        expect(lastMessage()).toBe("User has orders");
        wrapper.unmount();
    });

    it("shows the request-failed message when there is no error body", async () => {
        vi.mocked(useAsyncAxios).mockRejectedValue(httpError(500, "<html>") as never);
        const wrapper = mountAction();
        await confirm(wrapper);

        expect(lastMessage()).toBe("Something went wrong. Please try again.");
        wrapper.unmount();
    });

    it("shows the request-failed message for a network error", async () => {
        vi.mocked(useAsyncAxios).mockRejectedValue(new Error("Network Error") as never);
        const wrapper = mountAction();
        await confirm(wrapper);

        expect(lastMessage()).toBe("Something went wrong. Please try again.");
        wrapper.unmount();
    });

    it("shows the check-input message for an error body without a message", async () => {
        vi.mocked(useAsyncAxios).mockRejectedValue(httpError(422, { errors: {} }) as never);
        const wrapper = mountAction();
        await confirm(wrapper);

        expect(lastMessage()).toBe("Please check input values.");
        wrapper.unmount();
    });

    it("treats a success without a JSON object body, such as null or a 204, as a success", async () => {
        for (const body of [null, ""]) {
            const { table, reloads } = await mountTable();
            vi.mocked(useAsyncAxios).mockResolvedValue(body as never);
            const before = useMessageStore().items.length;
            const wrapper = mountAction();
            await confirm(wrapper);

            expect(useMessageStore().items.length).toBe(before);
            expect(reloads()).toBe(1);
            table.unmount();
            wrapper.unmount();
        }
    });

    it("shows the request-failed message for a 422 whose body isn't an object", async () => {
        vi.mocked(useAsyncAxios).mockRejectedValue(httpError(422, "Unprocessable") as never);
        const wrapper = mountAction();
        await confirm(wrapper);

        expect(lastMessage()).toBe("Something went wrong. Please try again.");
        wrapper.unmount();
    });

    it("uses title, description and tooltip over the locale's texts", async () => {
        const wrapper = mountAction({
            title: "Archive user?",
            description: "They can be restored later.",
            tooltip: "Archive"
        });
        const trigger = wrapper.find(".v-btn");
        expect(trigger.attributes("aria-label")).toBe("Archive");
        await trigger.trigger("click");
        await flushPromises();

        const dialog = document.body.querySelector('[role="alertdialog"]')!;
        expect(dialog.textContent).toContain("Archive user?");
        expect(dialog.textContent).toContain("They can be restored later.");
        expect(dialog.textContent).not.toContain("Are you sure");
        wrapper.unmount();
    });

    it("cancels without a request", async () => {
        const wrapper = mountAction();
        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
            .find((b) => b.textContent?.trim() === "Cancel")!
            .click();
        await flushPromises();

        expect(useAsyncAxios).not.toHaveBeenCalled();
        expect(wrapper.findComponent(VDialog).props("modelValue")).toBe(false);
        wrapper.unmount();
    });

    it("closes on Escape or a scrim click, without a request", async () => {
        const wrapper = mountAction();
        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();
        // What VDialog emits for Escape and an outside click.
        wrapper.findComponent(VDialog).vm.$emit("update:modelValue", false);
        await flushPromises();

        expect(wrapper.findComponent(VDialog).props("modelValue")).toBe(false);
        expect(useAsyncAxios).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it("sends one request for repeated Confirm clicks while it runs", async () => {
        let resolve!: (body: unknown) => void;
        vi.mocked(useAsyncAxios).mockImplementation(
            () => new Promise((r) => (resolve = r)) as never
        );
        const wrapper = mountAction();
        await confirm(wrapper);
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
            .find((b) => b.textContent?.trim() === "Confirm")!
            .click();
        await flushPromises();

        expect(useAsyncAxios).toHaveBeenCalledTimes(1);
        // A dialog mid-request can't be dismissed by its scrim.
        expect(wrapper.findComponent(VDialog).props("persistent")).toBe(true);
        resolve({});
        await flushPromises();
        expect(wrapper.findComponent(VDialog).props("modelValue")).toBe(false);
        wrapper.unmount();
    });

    it("keeps the row selectable after another method, such as a POST, and still reloads", async () => {
        const { table, reloads } = await mountTable();
        vi.mocked(useAsyncAxios).mockResolvedValue({ message: "Sent" } as never);
        const wrapper = mountAction({ method: "POST", action: "users/invite" });
        await confirm(wrapper);

        expect(vi.mocked(useAsyncAxios).mock.calls[0]).toEqual([
            "users/invite/7",
            expect.objectContaining({ method: "POST" })
        ]);
        expect(table.emitted("update:modelValue")).toBeUndefined();
        expect(reloads()).toBe(1);
        table.unmount();
        wrapper.unmount();
    });

    it("reloads the list `list-id` names, and nothing without one or an enclosing list", async () => {
        const { table, reloads } = await mountTable("orders");
        vi.mocked(useAsyncAxios).mockResolvedValue({} as never);

        const named = mountAction({ listId: "orders" });
        await confirm(named);
        expect(table.emitted("update:modelValue")).toEqual([[[8]]]);
        expect(reloads()).toBe(1);
        named.unmount();

        // An `id` is the button's own, as on any component.
        const loose = mountAction({ listId: undefined, id: "orders" });
        expect(loose.find(".v-btn").attributes("id")).toBe("orders");
        await confirm(loose);
        expect(reloads()).toBe(1);
        table.unmount();
        loose.unmount();
    });

    it("aborts its request when it unmounts, without an error message", async () => {
        let signal: AbortSignal | undefined;
        vi.mocked(useAsyncAxios).mockImplementation(((
            _url: string,
            config: { signal: AbortSignal }
        ) => {
            signal = config.signal;
            return new Promise((_, reject) =>
                signal!.addEventListener("abort", () =>
                    reject(Object.assign(new Error("canceled"), { name: "CanceledError" }))
                )
            );
        }) as never);
        const before = useMessageStore().items.length;
        const wrapper = mountAction();
        await confirm(wrapper);
        wrapper.unmount();
        await flushPromises();

        expect(signal?.aborted).toBe(true);
        expect(useMessageStore().items.length).toBe(before);
    });

    it("shows a 401's message like any other error body", async () => {
        vi.mocked(useAsyncAxios).mockRejectedValue(
            httpError(401, { errorCode: "unauthenticated", error: "Log in first" }) as never
        );
        const wrapper = mountAction();
        await confirm(wrapper);

        expect(lastMessage()).toBe("Log in first");
        wrapper.unmount();
    });
});
