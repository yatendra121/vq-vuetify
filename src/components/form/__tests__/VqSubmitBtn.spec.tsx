import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { ref } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqForm } from "../VqForm";
import { VqSubmitBtn } from "../VqSubmitBtn";

describe("VqSubmitBtn", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
    });

    const mountBtn = (options: Record<string, any> = {}) =>
        mount(VqSubmitBtn, {
            global: { plugins: [vuetify, pinia], ...(options.global ?? {}) },
            ...options
        });

    it("falls back to the localized 'Submit' label", () => {
        const wrapper = mountBtn();
        expect(wrapper.text()).toContain("Submit");
    });

    it("renders the `text` prop when provided", () => {
        const wrapper = mountBtn({ props: { text: "Save changes" } });
        expect(wrapper.text()).toContain("Save changes");
        expect(wrapper.text()).not.toContain("Submit");
    });

    it("prefers the default slot over the text prop", () => {
        const wrapper = mountBtn({
            props: { text: "Save changes" },
            slots: { default: () => "Go!" }
        });
        expect(wrapper.text()).toContain("Go!");
        expect(wrapper.text()).not.toContain("Save changes");
    });

    it("is not loading when no form id is injected", () => {
        const wrapper = mountBtn();
        expect(wrapper.find(".v-btn").classes()).not.toContain("v-btn--loading");
    });

    it.each([
        ["the `form` prop", { form: "create-user" }, {}],
        ["an injected `formId`", {}, { formId: ref("create-user") }]
    ])("shows the loading state of the form named by %s", async (_, props, provide) => {
        vi.mocked(useAsyncAxios).mockReturnValue(new Promise(() => {}) as never);
        const form = mount(VqForm, {
            props: { id: "create-user", action: "users" },
            global: { plugins: [vuetify, pinia] }
        });
        const wrapper = mountBtn({ props, global: { plugins: [vuetify, pinia], provide } });
        const isLoading = () => wrapper.find(".v-btn").classes().includes("v-btn--loading");
        expect(isLoading()).toBe(false);

        await form.find("form").trigger("submit");
        await flushPromises();
        expect(isLoading()).toBe(true);
        expect(wrapper.find("button").attributes("form")).toBe((props as { form?: string }).form);
    });

    it("renders a submit-type button", () => {
        const wrapper = mountBtn();
        expect(wrapper.find("button").attributes("type")).toBe("submit");
    });
});
