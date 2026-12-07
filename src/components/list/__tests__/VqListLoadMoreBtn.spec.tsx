import { VqListLoadMoreBtn } from "../VqListLoadMoreBtn";

import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { ref } from "vue";

describe("VqListLoadMoreBtn", () => {
    const vuetify = createVuetify();

    const mountBtn = (injection: Record<string, any>) =>
        mount(VqListLoadMoreBtn, {
            global: { plugins: [vuetify], provide: { vqList: injection } }
        });

    it("renders the localized 'Load more' button when the list is not finished", () => {
        const wrapper = mountBtn({
            loading: ref(false),
            finished: ref(false),
            tableListId: "users",
            addLoadMoreBtn: () => () => {},
            loadMore: vi.fn()
        });
        expect(wrapper.find(".v-btn").exists()).toBe(true);
        expect(wrapper.text()).toContain("Load more");
    });

    it("calls loadMore from the injection when clicked", async () => {
        const loadMore = vi.fn();
        const wrapper = mountBtn({
            loading: ref(false),
            finished: ref(false),
            tableListId: "users",
            addLoadMoreBtn: () => () => {},
            loadMore
        });

        await wrapper.find(".v-btn").trigger("click");
        expect(loadMore).toHaveBeenCalledTimes(1);
    });

    it("hides the button once the list is finished", () => {
        const wrapper = mountBtn({
            loading: ref(false),
            finished: ref(true),
            tableListId: "users",
            addLoadMoreBtn: () => () => {},
            loadMore: vi.fn()
        });
        expect(wrapper.find(".v-btn").exists()).toBe(false);
    });

    it("does not warn about attrs once the list is finished", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        mount(VqListLoadMoreBtn, {
            attrs: { id: "more" },
            global: {
                plugins: [createVuetify()],
                provide: {
                    vqList: {
                        loading: ref(false),
                        finished: ref(true),
                        tableListId: "users",
                        addLoadMoreBtn: () => () => {},
                        loadMore: vi.fn()
                    }
                }
            }
        });
        expect(warn.mock.calls.flat().join(" ")).not.toContain("Extraneous");
        warn.mockRestore();
    });

    it("shows the loading state without disabling the button, so it keeps keyboard focus", async () => {
        const loading = ref(false);
        const wrapper = mount(VqListLoadMoreBtn, {
            global: {
                plugins: [vuetify],
                provide: {
                    vqList: {
                        loading,
                        finished: ref(false),
                        tableListId: "u",
                        loadMore: vi.fn(),
                        addLoadMoreBtn: () => () => {}
                    }
                }
            },
            attachTo: document.body
        });
        const button = wrapper.find("button").element as HTMLButtonElement;
        button.focus();
        loading.value = true;
        await wrapper.vm.$nextTick();

        const classes = wrapper.find(".v-btn").classes();
        expect(classes).toContain("v-btn--loading");
        expect(classes).not.toContain("v-btn--disabled");
        expect(button.disabled).toBe(false);
        expect(button.getAttribute("aria-busy")).toBe("true");
        expect(document.activeElement).toBe(button);
        wrapper.unmount();
    });
});
