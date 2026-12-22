import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";
import { ref } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqDataTable, VqList, VqListLoadMoreBtn, VqTableFilter, VqTextField } from "../../..";

const settle = async (ms = 30) => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, ms));
    await flushPromises();
};
const urls = () =>
    vi.mocked(useAsyncAxios).mock.calls.map(([url]) => decodeURIComponent(String(url)));
const rows = (n: number, total?: number) => ({
    data: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `n${i + 1}` })),
    ...(total === undefined ? {} : { total })
});
const headers = [{ title: "Name", key: "name" }];

// How tables and lists decide what to request, and how often.
describe("data loading", () => {
    const plugins = (vuetify = createVuetify()) => {
        const pinia = createPinia();
        setActivePinia(pinia);
        return { global: { plugins: [vuetify, pinia] }, attachTo: document.body };
    };

    beforeEach(() => {
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue(rows(10, 50) as never);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    describe("VqDataTable", () => {
        it("sends search and starts from the first page, once", async () => {
            const search = ref("");
            mount(
                () => (
                    <VqDataTable action="users" headers={headers} page={3} search={search.value} />
                ),
                plugins()
            );
            await settle();
            search.value = "ann";
            await settle();

            expect(urls()).toEqual([
                "users?page=3&itemsPerPage=10",
                "users?search=ann&page=1&itemsPerPage=10"
            ]);
        });

        it("waits filter-debounce before sending search", async () => {
            const search = ref("");
            mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        search={search.value}
                        // Wide enough that a slow, loaded test run still checks inside it.
                        filterDebounce={400}
                    />
                ),
                plugins()
            );
            await settle();
            // Each change starts the wait again: the first one's would be over by now.
            search.value = "a";
            await settle(250);
            search.value = "an";
            await settle(250);
            expect(urls()).toHaveLength(1);
            await settle(300);
            expect(urls()).toEqual([
                "users?page=1&itemsPerPage=10",
                "users?search=an&page=1&itemsPerPage=10"
            ]);
        });

        it("takes filter-debounce from Vuetify defaults", async () => {
            const search = ref("");
            const vuetify = createVuetify({
                // Wide enough that a slow, loaded test run still checks inside it.
                defaults: { VqDataTable: { filterDebounce: 300 } }
            });
            mount(
                () => <VqDataTable action="users" headers={headers} search={search.value} />,
                plugins(vuetify)
            );
            await settle();
            search.value = "a";
            await settle(10);
            expect(urls()).toHaveLength(1);
            await settle(400);
            expect(urls()).toHaveLength(2);
        });

        it("passes the table props of Vuetify defaults on, but not its own options", async () => {
            const vuetify = createVuetify({
                defaults: { VqDataTable: { density: "compact", filterDebounce: 60 } }
            });
            const wrapper = mount(
                () => <VqDataTable action="users" headers={headers} />,
                plugins(vuetify)
            );
            await settle();
            const table = wrapper.find(".v-table");
            expect(table.classes()).toContain("v-table--density-compact");
            expect(table.attributes()).not.toHaveProperty("filterdebounce");
        });

        it("sends params, and refetches from the first page only when they change", async () => {
            const status = ref("active");
            const tick = ref(0);
            mount(
                () => (
                    <div data-tick={tick.value}>
                        <VqDataTable
                            action="users"
                            headers={headers}
                            page={2}
                            params={{ status: status.value }}
                        />
                    </div>
                ),
                plugins()
            );
            await settle();
            tick.value++;
            await settle();
            expect(urls()).toEqual(["users?status=active&page=2&itemsPerPage=10"]);

            status.value = "blocked";
            await settle();
            expect(urls()[1]).toBe("users?status=blocked&page=1&itemsPerPage=10");
            expect(urls()).toHaveLength(2);
        });

        it("goes back to page 1 with one request when items-per-page changes", async () => {
            const perPage = ref(10);
            mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        page={3}
                        itemsPerPage={perPage.value}
                    />
                ),
                plugins()
            );
            await settle();
            perPage.value = 25;
            await settle();
            expect(urls()).toEqual([
                "users?page=3&itemsPerPage=10",
                "users?page=1&itemsPerPage=25"
            ]);
        });

        it("sends one first request with the values of a filter placed after it, on its page", async () => {
            const wrapper = mount(
                () => (
                    <div>
                        <VqDataTable
                            id="t"
                            action="users"
                            headers={headers}
                            page={3}
                            // For what the user changes, not for the first values.
                            filterDebounce={10}
                        />
                        <VqTableFilter id="t" initialValues={{ q: "x" }}>
                            <VqTextField name="q" />
                        </VqTableFilter>
                    </div>
                ),
                plugins()
            );
            await settle();
            expect(urls()).toEqual(["users?q=x&page=3&itemsPerPage=10"]);

            await wrapper.find("form input").setValue("y");
            await settle();
            expect(urls()[1]).toBe("users?q=y&page=1&itemsPerPage=10");
        });

        it("sends one request for a sort and a page change made together", async () => {
            const sortBy = ref<{ key: string; order: "asc" | "desc" }[]>([]);
            const pageNo = ref(1);
            mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        page={pageNo.value}
                        sortBy={sortBy.value}
                    />
                ),
                plugins()
            );
            await settle();
            sortBy.value = [{ key: "name", order: "desc" }];
            pageNo.value = 2;
            await settle();
            expect(urls()).toEqual([
                "users?page=1&itemsPerPage=10",
                "users?page=2&itemsPerPage=10&sortBy[0][name]=desc"
            ]);
        });

        it("keeps v-model selection with show-select", async () => {
            const selected = ref<number[]>([]);
            const wrapper = mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        showSelect
                        modelValue={selected.value}
                        {...{
                            "onUpdate:modelValue": (v: unknown) => (selected.value = v as number[])
                        }}
                    />
                ),
                plugins()
            );
            await settle();
            await wrapper.findAll("tbody .v-selection-control input")[1].trigger("click");
            await settle();
            expect(selected.value).toEqual([2]);
        });
    });

    describe("VqList", () => {
        it("pages a response without a total until a short page", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({
                data: rows(2).data
            } as never);
            const wrapper = mount(() => <VqList action="posts" itemsPerPage={2} />, plugins());
            await settle();
            const loadMore = () => wrapper.findAll(".v-btn").find((b) => b.text() === "Load more");
            expect(loadMore()).toBeTruthy();

            vi.mocked(useAsyncAxios).mockResolvedValue({
                data: rows(1).data
            } as never);
            await loadMore()!.trigger("click");
            await settle();
            expect(loadMore()).toBeUndefined();
            expect(urls()).toEqual(["posts?page=1&itemsPerPage=2", "posts?page=2&itemsPerPage=2"]);
        });

        it("leaves out its own button while the app places a VqListLoadMoreBtn in it", async () => {
            const own = ref(true);
            const wrapper = mount(
                () => (
                    <VqList action="posts">
                        {{
                            default: ({ items }: { items: { name: string }[] }) => [
                                ...items.map((item) => <p>{item.name}</p>),
                                own.value && <VqListLoadMoreBtn text="More posts" />
                            ]
                        }}
                    </VqList>
                ),
                plugins()
            );
            await settle();
            const labels = () => wrapper.findAll(".v-btn").map((b) => b.text());
            // As 0.9 lists were written: one button, the app's.
            expect(labels()).toEqual(["More posts"]);

            await wrapper.find(".v-btn").trigger("click");
            await settle();
            expect(urls()).toEqual([
                "posts?page=1&itemsPerPage=10",
                "posts?page=2&itemsPerPage=10"
            ]);

            own.value = false;
            await settle();
            expect(labels()).toEqual(["Load more"]);
        });

        it("shows No data available when nothing comes back, or the no-data slot", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(rows(0, 0) as never);
            const plain = mount(() => <VqList action="posts" />, plugins());
            await settle();
            expect(plain.text()).toContain("No data available");

            const slotted = mount(
                () => <VqList action="posts" v-slots={{ "no-data": () => <p>Nothing yet</p> }} />,
                plugins()
            );
            await settle();
            expect(slotted.text()).toContain("Nothing yet");
            expect(slotted.text()).not.toContain("No data available");

            // An empty slot, `<template #no-data />`, hides the row.
            const hidden = mount(
                () => <VqList action="posts" v-slots={{ "no-data": () => [] }} />,
                plugins()
            );
            await settle();
            expect(hidden.text()).not.toContain("No data available");
        });

        it("sends search and params, and starts over once when they change", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(rows(2, 9) as never);
            const search = ref("");
            const status = ref("new");
            mount(
                () => (
                    <VqList
                        action="posts"
                        search={search.value}
                        params={{ status: status.value }}
                    />
                ),
                plugins()
            );
            await settle();
            search.value = "vue";
            status.value = "old";
            await settle();
            expect(urls()).toEqual([
                "posts?status=new&page=1&itemsPerPage=10",
                "posts?status=old&search=vue&page=1&itemsPerPage=10"
            ]);
        });

        it("in infinite mode sends one first request", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(rows(10, 50) as never);
            mount(() => <VqList action="posts" infinite />, plugins());
            await settle();
            expect(urls()).toEqual(["posts?page=1&itemsPerPage=10"]);
        });
    });
});
