import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { defineComponent, ref } from "vue";
import { VDataTableServer } from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqDataTable } from "../VqDataTable";
import { VqList } from "../VqList";
import { VqTableFilter } from "../VqTableFilter";
import { VqTextField } from "../../fields/VqTextField";
import { VqDataTableItemAction } from "../VqDataTableItemAction";
import { useVqListControls } from "../../../composables/useListControls";
import { fakeTimers, wait } from "../../../__tests__/timers";

const page = (items: unknown[], total: number) => ({ data: { data: items, total } });
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => decodeURIComponent(url));

describe("list & table behaviour", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue(page([], 0) as never);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    const plugins = () => ({ global: { plugins: [vuetify, pinia] } });
    const mountTable = (props: Record<string, unknown> = {}) =>
        mount(VqDataTable, { props: { id: "t", action: "users", ...props }, ...plugins() });
    const mountList = (props: Record<string, unknown> = {}, slots: Record<string, any> = {}) =>
        mount(VqList, {
            props: { id: "l", action: "posts", itemsPerPage: 2, ...props },
            slots,
            ...plugins()
        });

    describe("reload()", () => {
        it("refetches a table that has no VqTableFilter", async () => {
            mountTable();
            await flushPromises();
            const before = urls().length;

            useVqListControls("t").reload();
            await flushPromises();

            expect(urls().length).toBe(before + 1);
        });

        it("keeps the table on its current page", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 50) as never);
            mountTable({ page: 3 });
            await flushPromises();

            useVqListControls("t").reload();
            await flushPromises();

            expect(urls().at(-1)).toContain("page=3");
        });

        it("refetches a list that has no VqTableFilter, from page 1", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }, { id: 2 }], 9) as never);
            mountList();
            await flushPromises();

            useVqListControls("l").reload();
            await flushPromises();

            expect(urls()).toHaveLength(2);
            expect(urls()[1]).toContain("page=1");
        });

        it("reset() goes back to the table's first page", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 50) as never);
            mountTable({ page: 3 });
            await flushPromises();

            useVqListControls("t").reset();
            await flushPromises();

            expect(urls().at(-1)).toContain("page=1");
        });

        it("still works after a filter has been unmounted", async () => {
            const filter = mount(VqTableFilter, {
                props: { id: "t" },
                slots: { default: () => <VqTextField name="search" /> },
                ...plugins()
            });
            mountTable();
            await flushPromises();

            filter.unmount();
            await flushPromises();
            const before = urls().length;

            useVqListControls("t").reload();
            await flushPromises();

            expect(urls().length).toBe(before + 1);
        });

        it("VqDataTableItemAction refreshes its table after confirming", async () => {
            mountTable();
            await flushPromises();
            const before = urls().length;

            vi.mocked(useAsyncAxios).mockResolvedValue({ message: "Done" } as never);
            const action = mount(VqDataTableItemAction, {
                props: { listId: "t", action: "users/delete", itemId: 7 },
                ...plugins()
            });
            await action.find(".v-btn").trigger("click");
            await flushPromises();

            vi.mocked(useAsyncAxios).mockResolvedValueOnce({ message: "Done" } as never);
            vi.mocked(useAsyncAxios).mockResolvedValue(page([], 0) as never);
            Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
                .find((b) => b.textContent?.trim() === "Confirm")!
                .click();
            await flushPromises();

            expect(urls()[before]).toBe("users/delete/7");
            expect(urls().length).toBeGreaterThan(before + 1);
            action.unmount();
        });

        it("VqDataTableItemAction reloads the table its current id names", async () => {
            mountTable({ id: "other", action: "others" });
            mountTable();
            await flushPromises();

            vi.mocked(useAsyncAxios).mockResolvedValue({ message: "Done" } as never);
            const action = mount(VqDataTableItemAction, {
                props: { listId: "t", action: "users/delete", itemId: 7 },
                ...plugins()
            });
            await action.setProps({ listId: "other" });
            await action.find(".v-btn").trigger("click");
            await flushPromises();

            const before = urls().length;
            vi.mocked(useAsyncAxios).mockResolvedValue(page([], 0) as never);
            vi.mocked(useAsyncAxios).mockResolvedValueOnce({ message: "Done" } as never);
            Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
                .find((b) => b.textContent?.trim() === "Confirm")!
                .click();
            await flushPromises();

            expect(urls().slice(before)).toEqual([
                "users/delete/7",
                expect.stringMatching(/^others\?/)
            ]);
            action.unmount();
        });
    });

    describe("VqDataTable", () => {
        it("reads a @qnx/response page: rows in data, total at the top", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: [{ id: 1 }], total: 40 } as never);
            const wrapper = mountTable();
            await flushPromises();

            const table = wrapper.findComponent(VDataTableServer);
            expect(table.props("items")).toEqual([{ id: 1 }]);
            expect(table.props("itemsLength")).toBe(40);
        });

        it("follows later changes to itemsPerPage", async () => {
            const wrapper = mountTable();
            await flushPromises();

            await wrapper.setProps({ itemsPerPage: 25 });
            await flushPromises();

            expect(urls().at(-1)).toContain("itemsPerPage=25");
        });

        it("follows later changes to page", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 50) as never);
            const wrapper = mountTable();
            await flushPromises();

            await wrapper.setProps({ page: 4 });
            await flushPromises();

            expect(urls().at(-1)).toContain("page=4");
        });

        it("keeps the user's sort when an inline sortBy is re-created by a parent render", async () => {
            const tick = ref(0);
            const Host = defineComponent({
                setup() {
                    return () => (
                        <div>
                            <i>{tick.value}</i>
                            <VqDataTable
                                id="t"
                                action="users"
                                sortBy={[{ key: "a", order: "asc" }]}
                            />
                        </div>
                    );
                }
            });
            const wrapper = mount(Host, plugins());
            await flushPromises();

            const inner = wrapper.findComponent(VDataTableServer);
            inner.vm.$emit("update:sortBy", [{ key: "b", order: "desc" }]);
            await flushPromises();
            const before = urls().length;

            tick.value++;
            await flushPromises();

            expect(inner.props("sortBy")).toEqual([{ key: "b", order: "desc" }]);
            expect(urls().length).toBe(before);
        });

        it("applies a sortBy prop whose contents really changed", async () => {
            const wrapper = mountTable({ sortBy: [{ key: "a", order: "asc" }] });
            await flushPromises();

            await wrapper.setProps({ sortBy: [{ key: "b", order: "desc" }] });
            await flushPromises();

            expect(wrapper.findComponent(VDataTableServer).props("sortBy")).toEqual([
                { key: "b", order: "desc" }
            ]);
        });

        it("reads sortBy as Vuetify does: ascending without an order, unsorted with false", async () => {
            mountTable({
                sortBy: [{ key: "a" }, { key: "b", order: false }, { key: "c", order: "desc" }]
            });
            await flushPromises();
            expect(decodeURIComponent(urls()[0])).toContain("sortBy[0][a]=asc&sortBy[1][c]=desc");
            expect(urls()[0]).not.toContain("[b]");
        });

        it("takes page and items-per-page as attributes, as VDataTableServer does", async () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const wrapper = mountTable({ page: "2", itemsPerPage: "25", filterDebounce: "0" });
            await flushPromises();
            expect(urls()[0]).toContain("page=2&itemsPerPage=25");
            expect(wrapper.findComponent(VDataTableServer).props("page")).toBe(2);
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
        });

        it("sends no sort by default", async () => {
            mountTable();
            await flushPromises();
            expect(urls()[0]).not.toContain("sortBy");
        });

        it("sends no sort at all for an empty sortBy", async () => {
            mountTable({ sortBy: [] });
            await flushPromises();
            expect(urls()[0]).not.toContain("sortBy");
        });

        it("refetches when action changes", async () => {
            const wrapper = mountTable();
            await flushPromises();

            await wrapper.setProps({ action: "admins" });
            await flushPromises();

            expect(urls().at(-1)).toContain("admins?");
        });

        it("returns to the first page when action changes", async () => {
            const wrapper = mountTable({ page: 3 });
            await flushPromises();
            vi.mocked(useAsyncAxios).mockClear();

            await wrapper.setProps({ action: "admins" });
            await flushPromises();

            expect(urls()).toHaveLength(1);
            expect(decodeURIComponent(urls()[0])).toContain("admins?page=1&");
        });

        it("steps back to the last real page when the current one is empty", async () => {
            vi.mocked(useAsyncAxios)
                .mockResolvedValueOnce(page([], 21) as never)
                .mockResolvedValue(page([{ id: 1 }], 21) as never);

            mountTable({ page: 5, itemsPerPage: 10 });
            await flushPromises();

            expect(urls().at(-1)).toContain("page=3");
        });

        describe("going back to page 1 sends one request", () => {
            const FilteredTable = defineComponent({
                props: { page: { type: Number, default: 1 } },
                setup(props) {
                    return () => (
                        <div>
                            <VqTableFilter id="t">
                                <VqTextField name="search" />
                            </VqTableFilter>
                            <VqDataTable id="t" action="users" page={props.page} />
                        </div>
                    );
                }
            });

            const mountFiltered = async (startPage: number) => {
                vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 50) as never);
                const wrapper = mount(FilteredTable, { props: { page: startPage }, ...plugins() });
                await flushPromises();
                vi.mocked(useAsyncAxios).mockClear();
                return wrapper;
            };

            it.each([3, 1])("on a filter change from page %i", async (startPage) => {
                const wrapper = await mountFiltered(startPage);

                await wrapper.find("input").setValue("a");
                await flushPromises();

                expect(urls()).toHaveLength(1);
                expect(urls()[0]).toContain("search=a&page=1");
            });

            it.each([3, 1])("on reset() from page %i", async (startPage) => {
                await mountFiltered(startPage);

                useVqListControls("t").reset();
                await flushPromises();

                expect(urls()).toHaveLength(1);
                expect(urls()[0]).toContain("page=1");
            });
        });
    });

    describe("VqList", () => {
        it("reads a @qnx/response page and stops at its total", async () => {
            let loadMore = () => {};
            vi.mocked(useAsyncAxios).mockResolvedValue({
                data: [{ title: "Hello" }],
                total: 1
            } as never);
            const wrapper = mountList(
                {},
                {
                    default: (slot: any) => {
                        loadMore = slot.loadMore;
                        return slot.items.map((item: { title: string }) => <p>{item.title}</p>);
                    }
                }
            );
            await flushPromises();
            expect(wrapper.text()).toContain("Hello");

            loadMore();
            await flushPromises();
            expect(urls()).toHaveLength(1);
        });

        it("renders the load-more slot the README documents", async () => {
            const wrapper = mountList({}, { "load-more": () => <button class="more" /> });
            await flushPromises();
            expect(wrapper.find(".more").exists()).toBe(true);
        });

        it("lets VList render items itself when no slot is given", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ title: "Hello" }], 1) as never);
            const wrapper = mountList();
            await flushPromises();
            expect(wrapper.text()).toContain("Hello");
        });

        it("forwards other VList slots", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ title: "Hello" }], 1) as never);
            const wrapper = mountList({}, { title: () => <b class="custom">custom</b> });
            await flushPromises();
            expect(wrapper.find(".custom").exists()).toBe(true);
        });

        it("forwards the method prop", async () => {
            mountList({ method: "POST" });
            await flushPromises();
            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]).toMatchObject({ method: "POST" });
        });

        it("loadMore does nothing while a page is loading or the list is finished", async () => {
            let loadMore = () => {};
            let resolve: (value: unknown) => void = () => {};
            vi.mocked(useAsyncAxios).mockReturnValueOnce(
                new Promise((r) => (resolve = r)) as never
            );
            mountList(
                {},
                {
                    default: (slot: any) => {
                        loadMore = slot.loadMore;
                        return null;
                    }
                }
            );
            await flushPromises();

            loadMore();
            await flushPromises();
            expect(urls()).toHaveLength(1);

            resolve(page([{ id: 1 }, { id: 2 }], 2));
            await flushPromises();

            loadMore();
            await flushPromises();
            expect(urls()).toHaveLength(1);
        });

        it("takes items-per-page as an attribute, as the table's items-per-page", async () => {
            mountList({ itemsPerPage: "5" });
            await flushPromises();
            expect(urls()[0]).toContain("itemsPerPage=5");
        });

        it("refetches from page 1 when itemsPerPage changes", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }, { id: 2 }], 9) as never);
            const wrapper = mountList();
            await flushPromises();

            await wrapper.setProps({ itemsPerPage: 5 });
            await flushPromises();

            expect(urls().at(-1)).toContain("page=1");
            expect(urls().at(-1)).toContain("itemsPerPage=5");
        });
    });

    describe("VqTableFilter", () => {
        const Pair = defineComponent({
            props: { debounce: { type: Number, default: 0 } },
            setup(props) {
                return () => (
                    <div>
                        <VqTableFilter id="l" {...{ initialValues: { status: 0 } }}>
                            <VqTextField name="search" />
                        </VqTableFilter>
                        <VqList
                            id="l"
                            action="posts"
                            filterDebounce={props.debounce}
                            v-slots={{ default: () => null }}
                        />
                    </div>
                );
            }
        });

        it("does not natively submit (reload the page) on Enter", async () => {
            const submit = vi
                .spyOn(HTMLFormElement.prototype, "submit")
                .mockImplementation(() => {});
            const wrapper = mount(VqTableFilter, {
                props: { id: "l" },
                slots: { default: () => <VqTextField name="search" /> },
                ...plugins()
            });

            await wrapper.find("form").trigger("submit");
            await flushPromises();

            expect(submit).not.toHaveBeenCalled();
            submit.mockRestore();
        });

        it("calls a consumer's @submit handler once", async () => {
            const onSubmit = vi.fn();
            const wrapper = mount(VqTableFilter, {
                props: { id: "l" },
                attrs: { onSubmit },
                slots: { default: () => <VqTextField name="search" /> },
                ...plugins()
            });

            await wrapper.find("form").trigger("submit");
            await new Promise((r) => setTimeout(r, 20));
            await flushPromises();

            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        it("sends a 0 filter value to the server", async () => {
            mount(Pair, plugins());
            await flushPromises();
            expect(urls()[0]).toContain("status=0");
        });

        it("refetches on every filter change by default", async () => {
            const wrapper = mount(Pair, plugins());
            await flushPromises();
            const before = urls().length;

            await wrapper.find("input").setValue("a");
            await flushPromises();

            expect(urls().length).toBe(before + 1);
        });

        it("debounces filter changes when filterDebounce is set", async () => {
            fakeTimers();
            const wrapper = mount(Pair, { props: { debounce: 30 }, ...plugins() });
            await flushPromises();
            const before = urls().length;

            await wrapper.find("input").setValue("a");
            await flushPromises();
            await wrapper.find("input").setValue("ab");
            await flushPromises();
            expect(urls().length).toBe(before);

            await wait(60);
            await flushPromises();

            expect(urls().length).toBe(before + 1);
            expect(urls().at(-1)).toContain("search=ab");
        });

        it("drops a pending debounced change when reset() refetches first", async () => {
            fakeTimers();
            const wrapper = mount(Pair, { props: { debounce: 30 }, ...plugins() });
            await flushPromises();
            const before = urls().length;

            await wrapper.find("input").setValue("a");
            useVqListControls("l").reset();
            await flushPromises();
            await wait(60);
            await flushPromises();

            expect(urls().length).toBe(before + 1);
            expect(urls().at(-1)).toContain("search=a");
        });
    });

    describe("a VqTableFilter's starting values", () => {
        const mountWith = (
            Target: typeof VqDataTable | typeof VqList,
            filterFirst: boolean,
            initialValues: Record<string, unknown> = { status: "active" }
        ) => {
            const filter = <VqTableFilter id="t" initialValues={initialValues} />;
            const target = <Target id="t" action="users" />;
            const Page = defineComponent(() => () => (
                <div>{filterFirst ? [filter, target] : [target, filter]}</div>
            ));
            return mount(Page, plugins());
        };

        for (const [name, Target] of [
            ["VqDataTable", VqDataTable],
            ["VqList", VqList]
        ] as const) {
            it(`${name} sends them in its first request when the filter comes first`, async () => {
                mountWith(Target, true);
                await flushPromises();
                expect(urls()).toHaveLength(1);
                expect(urls()[0]).toContain("status=active");
            });

            it(`${name} refetches with them when the filter comes after it`, async () => {
                mountWith(Target, false);
                await flushPromises();
                expect(urls().at(-1)).toContain("status=active");
            });

            it(`${name} doesn't refetch for a later filter with only empty values`, async () => {
                mountWith(Target, false, { status: "" });
                await flushPromises();
                expect(urls()).toHaveLength(1);
            });
        }
    });
});
