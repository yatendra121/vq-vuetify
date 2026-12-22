import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { nextTick, type App } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqDataTable } from "../VqDataTable";
import { VqList } from "../VqList";

const rows = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => ({ id: from + i, name: `Row ${from + i}` }));

// Counts the updates of each component by name.
const renderCounter = () => {
    const counts: Record<string, number> = {};
    const plugin = {
        install: (app: App) =>
            app.mixin({
                beforeUpdate(this: { $options: { name?: string } }) {
                    const name = this.$options.name ?? "?";
                    counts[name] = (counts[name] ?? 0) + 1;
                }
            })
    };
    const reset = () => Object.keys(counts).forEach((key) => delete counts[key]);
    return { counts, plugin, reset };
};

describe("render counts", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    it("VqDataTable renders twice per load, as VDataTableServer does: loading, then the rows", async () => {
        vi.mocked(useAsyncAxios).mockImplementation(async () => ({ data: rows(1, 5), total: 50 }));
        const { counts, plugin, reset } = renderCounter();
        const wrapper = mount(VqDataTable, {
            props: { id: "t", action: "users", headers: [{ title: "Name", key: "name" }] },
            global: { plugins: [vuetify, pinia, plugin] }
        });
        await flushPromises();
        reset();

        await (wrapper.vm as unknown as VqDataTable).reload();
        await flushPromises();
        await nextTick();

        expect(counts.VqDataTable).toBe(2);
        expect(wrapper.findAll("tbody tr")).toHaveLength(5);
    });

    it("VqList without slots renders once per page, not again when loading starts", async () => {
        vi.mocked(useAsyncAxios).mockImplementation(async (url: string) => {
            const page = Number(new URLSearchParams(url.split("?")[1]).get("page"));
            return { data: rows((page - 1) * 5 + 1, 5), total: 50 };
        });
        const { counts, plugin, reset } = renderCounter();
        const wrapper = mount(VqList, {
            props: { id: "l", action: "posts", itemsPerPage: 5, itemTitle: "name" } as never,
            global: { plugins: [vuetify, pinia, plugin] }
        });
        await flushPromises();
        reset();

        await (wrapper.vm as unknown as VqList).loadMore();
        await flushPromises();
        await nextTick();

        expect(counts.VqList).toBe(1);
        expect(wrapper.findAll(".v-list-item")).toHaveLength(10);
    });

    it("VqList's slots still follow loading", async () => {
        let resolve!: (body: unknown) => void;
        vi.mocked(useAsyncAxios).mockImplementation(
            () => new Promise((r) => (resolve = r)) as never
        );
        const wrapper = mount(VqList, {
            props: { id: "l", action: "posts", itemsPerPage: 5 },
            slots: {
                default: (arg: any) => <span class="state">{String(arg.loading)}</span>,
                "load-more": (arg: any) => <span class="more">{String(arg.loading)}</span>
            },
            global: { plugins: [vuetify, pinia] }
        });
        await flushPromises();
        expect(wrapper.find(".state").text()).toBe("true");
        expect(wrapper.find(".more").text()).toBe("true");

        resolve({ data: rows(1, 5), total: 50 });
        await flushPromises();
        expect(wrapper.find(".state").text()).toBe("false");
        expect(wrapper.find(".more").text()).toBe("false");
    });
});
