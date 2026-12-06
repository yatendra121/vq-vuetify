import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { defineComponent, ref } from "vue";

vi.mock("@qnx/composables/axios", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables/axios")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables/axios";
import { VqDataTable } from "../VqDataTable";
import { VqList } from "../VqList";
import { VqTableFilter } from "../VqTableFilter";
import { VqTextField } from "../../fields/VqTextField";
import { useVqListControls } from "../../../composables/useListControls";
import { useListFilterStore } from "../../../stores/listFilter";
import { useListDataStore } from "../../../stores/list";

const page = (items: unknown[], total: number) => ({ data: items, total });
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => decodeURIComponent(url));

describe("list and table lifecycle", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 1) as never);
    });

    const plugins = () => ({ global: { plugins: [vuetify, pinia] } });

    describe.each([
        ["VqDataTable", VqDataTable],
        ["VqList", VqList]
    ] as const)("%s", (_name, Component) => {
        it("sends no request asked for in the tick it unmounts", async () => {
            const wrapper = mount(Component, { props: { id: "x", action: "users" }, ...plugins() });
            await flushPromises();
            const before = urls().length;

            // reload() queues the load for the next tick; the list is gone by then.
            const reload = (wrapper.vm as unknown as { reload: () => Promise<void> }).reload();
            wrapper.unmount();
            await reload;
            await flushPromises();

            expect(urls().length).toBe(before);
        });

        it("still loads for a reset when it stays mounted", async () => {
            mount(Component, { props: { id: "x", action: "users" }, ...plugins() });
            await flushPromises();
            const before = urls().length;

            useVqListControls("x").reset();
            await flushPromises();

            expect(urls().length).toBe(before + 1);
        });

        it("resolves a reload asked for before mount after it unmounted", async () => {
            const wrapper = mount(Component, {
                props: { id: "x", action: "users" },
                ...plugins()
            });
            wrapper.unmount();

            const reload = (wrapper.vm as unknown as { reload: () => Promise<void> }).reload();
            await expect(reload).resolves.toBeUndefined();
        });

        it("follows a changed id: its rows, controls and filter move with it", async () => {
            const id = ref("first");
            const Host = defineComponent({
                setup: () => () => <Component id={id.value} action="users" />
            });
            const wrapper = mount(Host, plugins());
            await flushPromises();

            id.value = "second";
            await flushPromises();

            const lists = useListDataStore().lists;
            const filters = useListFilterStore().filters;
            expect(lists.first_filter).toBeUndefined();
            expect(filters.first_filter).toBeUndefined();
            expect(lists.second_filter?.items).toEqual([{ id: 1 }]);

            const before = urls().length;
            useVqListControls("second").reload();
            await flushPromises();
            expect(urls().length).toBe(before + 1);

            wrapper.unmount();
            expect(lists.second_filter).toBeUndefined();
            expect(filters.second_filter).toBeUndefined();
        });

        it("stores the rows of a remount with the same id", async () => {
            const key = ref(0);
            const Host = defineComponent({
                setup: () => () => <Component key={key.value} id="x" action="users" />
            });
            mount(Host, plugins());
            await flushPromises();

            key.value++;
            await flushPromises();

            expect(useListDataStore().lists.x_filter?.items).toEqual([{ id: 1 }]);
        });
    });

    it("moves a VqTableFilter's values to the list its new id names", async () => {
        const id = ref("a");
        const Host = defineComponent({
            setup: () => () => (
                <>
                    <VqTableFilter id={id.value} initialValues={{ status: "open" }}>
                        <VqTextField name="status" />
                    </VqTableFilter>
                    <VqDataTable id="b" action="users" />
                </>
            )
        });
        mount(Host, plugins());
        await flushPromises();
        expect(urls().at(-1)).not.toContain("status=open");

        id.value = "b";
        await flushPromises();

        const filters = useListFilterStore().filters;
        expect(filters.a_filter).toBeUndefined();
        expect(filters.b_filter?.values).toEqual({ status: "open" });
        expect(urls().at(-1)).toContain("status=open");
    });
});
