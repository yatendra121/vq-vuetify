import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { nextTick } from "vue";
import { object, string } from "yup";
import { VSnackbarQueue } from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqDataTable,
    VqDataTableItemAction,
    VqForm,
    VqMessageQueue,
    VqOtpInput,
    VqTextField,
    VqTimePicker
} from "..";

// vee-validate debounces schema validation by 5ms.
const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 20));
    await flushPromises();
};

describe("accessibility", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    const inForm = (field: () => unknown, props: Record<string, unknown> = {}) =>
        mount(VqForm, {
            props: { id: "f", action: "x", ...props },
            slots: { default: field as never },
            global: { plugins: [vuetify, pinia] },
            attachTo: document.body
        });

    describe("fields", () => {
        it("mark their input aria-invalid while they show an error", async () => {
            const wrapper = inForm(() => <VqTextField name="email" label="Email" />, {
                validationSchema: object({ email: string().required("Email is required") })
            });
            const input = () => wrapper.find("input");
            expect(input().attributes("aria-invalid")).toBeUndefined();

            await wrapper.find("form").trigger("submit");
            await settle();
            expect(input().attributes("aria-invalid")).toBe("true");
            // The message is linked to the input, so it is read with it.
            const describedBy = input().attributes("aria-describedby")!;
            expect(document.getElementById(describedBy)?.textContent).toContain(
                "Email is required"
            );

            await input().setValue("a@b.c");
            await settle();
            expect(input().attributes("aria-invalid")).toBeUndefined();
        });

        it("count an app's error-messages as an error, and let an app's aria-invalid win", () => {
            const wrapper = inForm(() => [
                <VqTextField name="a" error-messages="Taken" />,
                <VqTextField name="b" error-messages="Taken" aria-invalid="false" />
            ]);
            const [a, b] = wrapper.findAll("input");
            expect(a.attributes("aria-invalid")).toBe("true");
            expect(b.attributes("aria-invalid")).toBe("false");
        });

        it("VqOtpInput links its message to the code input and marks it invalid", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" length={4} />, {
                validationSchema: object({ otp: string().required("Code is required") })
            });
            await wrapper.find("form").trigger("submit");
            await settle();

            const input = wrapper.find('input[autocomplete="one-time-code"]');
            expect(input.attributes("aria-invalid")).toBe("true");
            const describedBy = input.attributes("aria-describedby")!;
            expect(document.getElementById(describedBy)?.textContent).toContain("Code is required");
        });

        it("VqTimePicker tells screen readers its input opens a picker, and whether it is open", async () => {
            const wrapper = inForm(() => <VqTimePicker name="at" label="Time" />);
            const input = () => wrapper.find("input");
            expect(input().attributes("role")).toBe("combobox");
            expect(input().attributes("aria-haspopup")).toBe("dialog");
            expect(input().attributes("aria-expanded")).toBe("false");

            await input().trigger("keydown", { key: "ArrowDown" });
            expect(input().attributes("aria-expanded")).toBe("true");
            const menu = document.getElementById(input().attributes("aria-controls")!);
            expect(menu?.querySelector(".v-time-picker")).not.toBeNull();
        });

        it("VqTimePicker's input names the menu by the id menu-props give it", async () => {
            const wrapper = inForm(() => <VqTimePicker name="at" menuProps={{ id: "my-menu" }} />);
            await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
            expect(wrapper.find("input").attributes("aria-controls")).toBe("my-menu");
            expect(document.getElementById("my-menu")).not.toBeNull();
        });
    });

    describe("VqDataTableItemAction's confirmation", () => {
        const button = (label: string) =>
            Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn")).find(
                (b) => b.textContent?.trim() === label
            )!;
        const mountAction = () =>
            mount(VqDataTableItemAction, {
                props: { action: "users", itemId: 7 },
                global: { plugins: [vuetify, pinia] },
                attachTo: document.body
            });

        it("is an alert dialog named by its title and described by its text", async () => {
            const wrapper = mountAction();
            const trigger = wrapper.find("button");
            expect(trigger.attributes("aria-haspopup")).toBe("dialog");
            await trigger.trigger("click");
            await flushPromises();

            const dialog = document.body.querySelector('[role="alertdialog"]')!;
            expect(dialog).not.toBeNull();
            expect(dialog.getAttribute("aria-modal")).toBe("true");
            const title = document.getElementById(dialog.getAttribute("aria-labelledby")!);
            const text = document.getElementById(dialog.getAttribute("aria-describedby")!);
            expect(title?.textContent).toBe("Confirmation");
            expect(text?.textContent).toBe("Are you sure you want to delete this record?");
            wrapper.unmount();
        });

        it("gives focus back to its button when it closes", async () => {
            const wrapper = mountAction();
            const trigger = wrapper.find("button").element as HTMLElement;
            trigger.focus();
            await wrapper.find("button").trigger("click");
            await flushPromises();

            button("Cancel").focus();
            button("Cancel").click();
            await flushPromises();
            await nextTick();
            expect(document.activeElement).toBe(trigger);
            wrapper.unmount();
        });

        it("leaves focus where the user moved it", async () => {
            const elsewhere = document.createElement("input");
            document.body.appendChild(elsewhere);
            const wrapper = mountAction();
            await wrapper.find("button").trigger("click");
            await flushPromises();

            elsewhere.focus();
            button("Cancel").click();
            await flushPromises();
            await nextTick();
            expect(document.activeElement).toBe(elsewhere);
            wrapper.unmount();
        });
    });

    it("VqDataTable is aria-busy while a page loads", async () => {
        let resolve!: (body: unknown) => void;
        vi.mocked(useAsyncAxios).mockImplementation(
            () => new Promise((r) => (resolve = r)) as never
        );
        const wrapper = mount(VqDataTable, {
            props: { id: "t", action: "users", headers: [{ title: "Name", key: "name" }] },
            global: { plugins: [vuetify, pinia] }
        });
        await flushPromises();
        expect(wrapper.find(".v-data-table").attributes("aria-busy")).toBe("true");

        resolve({ data: [{ id: 1, name: "Ann" }], total: 1 });
        await flushPromises();
        expect(wrapper.find(".v-data-table").attributes("aria-busy")).toBeUndefined();
        wrapper.unmount();
    });

    it("VqMessageQueue keeps a message up for Vuetify's 5 seconds, long enough to read", () => {
        const wrapper = mount(VqMessageQueue, { global: { plugins: [vuetify, pinia] } });
        expect(wrapper.findComponent(VSnackbarQueue).props("timeout")).toBe(5000);
    });
});
