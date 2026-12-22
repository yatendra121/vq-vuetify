import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";
import { nextTick, reactive, ref } from "vue";
import { CanceledError } from "axios";
import { VDataTableServer, VList } from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqAutocomplete,
    VqDataTable,
    VqDataTableItemAction,
    VqForm,
    VqList,
    VqTableFilter,
    VqTextField,
    useVqListControls
} from "../../..";
import { fakeTimers, wait } from "../../../__tests__/timers";

const request = vi.mocked(useAsyncAxios);
const urls = () => request.mock.calls.map(([url]) => decodeURIComponent(String(url)));
const headers = [{ title: "Name", key: "name" }];
/** `count` rows with the ids from `first`. */
const rows = (count: number, first = 1) =>
    Array.from({ length: count }, (_, i) => ({ id: first + i, name: `n${first + i}` }));

const plugins = () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    return { global: { plugins: [createVuetify(), pinia] }, attachTo: document.body };
};

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ data: rows(10), total: 50 } as never);
});
afterEach(() => {
    document.body.innerHTML = "";
});

describe("an action that already has a query", () => {
    it("gets the table's, list's and autocomplete's own values after it", async () => {
        mount(
            () => [
                <VqDataTable action="users?role=admin" headers={headers} />,
                <VqList action="posts?draft=1" />,
                <VqForm action="save">
                    <VqAutocomplete name="plan" action="plans?type=a" params={{ active: 1 }} />
                </VqForm>
            ],
            plugins()
        );
        await flushPromises();

        expect(urls().sort()).toEqual([
            "plans?type=a&active=1",
            "posts?draft=1&page=1&itemsPerPage=10",
            "users?role=admin&page=1&itemsPerPage=10"
        ]);
    });

    it("keeps its query after the row's id", async () => {
        const wrapper = mount(
            () => <VqDataTableItemAction action="users?force=1" itemId={7} />,
            plugins()
        );
        await wrapper.find("button").trigger("click");
        await flushPromises();
        [...document.querySelectorAll<HTMLElement>(".v-dialog button")]
            .find((button) => button.textContent === "Confirm")!
            .click();
        await flushPromises();

        expect(urls()).toEqual(["users/7?force=1"]);
    });
});

describe("VqDataTable's v-model:page", () => {
    const mountTable = async (page: number) => {
        const state = reactive({ page, itemsPerPage: 10, search: "" });
        const updates: number[] = [];
        const wrapper = mount(
            () => (
                <VqDataTable
                    id="users"
                    action="users"
                    headers={headers}
                    page={state.page}
                    itemsPerPage={state.itemsPerPage}
                    search={state.search}
                    onUpdate:page={(value: number) => {
                        updates.push(value);
                        state.page = value;
                    }}
                />
            ),
            plugins()
        );
        await flushPromises();
        return { state, updates, table: wrapper.findComponent(VDataTableServer) };
    };

    it.each([
        ["search", (state: { search: string }) => (state.search = "ann")],
        ["items-per-page", (state: { itemsPerPage: number }) => (state.itemsPerPage = 5)],
        ["reset()", () => useVqListControls("users").reset()]
    ])("goes to 1 with the table on %s", async (_name, change) => {
        const { state, updates, table } = await mountTable(3);
        change(state);
        await flushPromises();

        expect(table.props("page")).toBe(1);
        expect(updates).toEqual([1]);

        // The parent can ask for page 3 again.
        state.page = 3;
        await flushPromises();
        expect(table.props("page")).toBe(3);
        expect(updates).toEqual([1]);
    });

    it("gets the user's page and page size changes once each", async () => {
        const { updates, table } = await mountTable(1);
        table.vm.$emit("update:page", 2);
        await flushPromises();
        expect(updates).toEqual([2]);

        // VDataTableServer goes back to page 1 itself, right after the new size.
        table.vm.$emit("update:itemsPerPage", 25);
        table.vm.$emit("update:page", 1);
        await flushPromises();
        expect(updates).toEqual([2, 1]);
    });
});

describe("VqList after removeItem()", () => {
    // Answers from `db`, as a server does.
    const serve = (db: { ids: number[]; total?: boolean }) =>
        request.mockImplementation((async (url: string) => {
            const query = new URLSearchParams(String(url).split("?")[1]);
            const size = Number(query.get("itemsPerPage"));
            const start = (Number(query.get("page")) - 1) * size;
            return {
                data: db.ids.slice(start, start + size).map((id) => ({ id })),
                ...(db.total === false ? {} : { total: db.ids.length })
            };
        }) as never);
    const ids = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const pages = () => urls().map((url) => Number(/page=(\d+)/.exec(url)![1]));

    const mountList = async (loadedPages: number) => {
        let slotItems: { id: number }[] = [];
        const wrapper = mount(VqList, {
            ...plugins(),
            props: { id: "posts", action: "posts", itemsPerPage: 5 },
            slots: {
                default: ({ items }: { items: { id: number }[] }) => {
                    slotItems = items;
                    return items.map((item) => <p>{item.id}</p>);
                }
            }
        });
        const list = wrapper.vm as unknown as VqList;
        await flushPromises();
        for (let page = 1; page < loadedPages; page++) await list.loadMore();
        request.mockClear();
        const controls = useVqListControls("posts");
        const shown = () =>
            wrapper
                .findComponent(VList)
                .props("items")!
                .map((item: { id: number }) => item.id);
        return { list, controls, shown, slotItems: () => slotItems };
    };

    it("loads the row that moved up into a loaded page", async () => {
        const db = { ids: ids(1, 20) };
        serve(db);
        const { list, controls, shown } = await mountList(2);

        db.ids = db.ids.filter((id) => id !== 3);
        controls.removeItem(3);
        expect(await list.loadMore()).toBe("ok");
        expect(shown()).toEqual(db.ids.slice(0, 15));
        expect(pages()).toEqual([2, 3]);

        // Made up for: the page after asks once again.
        expect(await list.loadMore()).toBe("empty");
        expect(shown()).toEqual(db.ids);
        expect(pages()).toEqual([2, 3, 4]);
    });

    it("reads as many pages again as the removed rows reach", async () => {
        const db = { ids: ids(1, 30) };
        serve(db);
        const { list, controls, shown } = await mountList(3);

        const gone = ids(1, 7);
        db.ids = db.ids.filter((id) => !gone.includes(id));
        gone.forEach((id) => controls.removeItem(id));
        await list.loadMore();
        expect(pages()).toEqual([2, 3, 4]);
        expect(shown()).toEqual(db.ids.slice(0, 20));
    });

    it("doesn't bring back a row the server still has", async () => {
        serve({ ids: ids(1, 20) });
        const { list, controls, shown } = await mountList(2);
        controls.removeItem(3);
        await list.loadMore();
        expect(shown()).toEqual(ids(1, 15).filter((id) => id !== 3));
    });

    it.each([true, false])("stops when that was the last row (total: %s)", async (total) => {
        const db = { ids: ids(1, 11), total };
        serve(db);
        const { list, controls, shown } = await mountList(2);
        db.ids = db.ids.filter((id) => id !== 3 && id !== 4);
        controls.removeItem(3);
        controls.removeItem(4);
        expect(await list.loadMore()).toBe("empty");
        expect(shown()).toEqual(db.ids);
        expect(pages()).toEqual([2]);
    });

    it("still loads the next page after the app added rows of its own", async () => {
        serve({ ids: ids(1, 20) });
        const { list, shown, slotItems } = await mountList(1);
        // Through the slot's `items`, such as new posts put on top.
        slotItems().unshift(...ids(101, 106).map((id) => ({ id })));
        expect(await list.loadMore()).toBe("ok");
        expect(pages()).toEqual([2]);
        expect(shown()).toEqual([...ids(101, 106), ...ids(1, 10)]);
    });

    it("counts rows the app removed through the slot's items too", async () => {
        const db = { ids: ids(1, 20) };
        serve(db);
        const { list, shown, slotItems } = await mountList(2);
        db.ids = db.ids.filter((id) => id !== 3);
        slotItems().splice(2, 1);
        await list.loadMore();
        expect(shown()).toEqual(db.ids.slice(0, 15));
    });

    it("tries again after a failure, without skipping or repeating a row", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const db = { ids: ids(1, 20) };
        serve(db);
        const { list, controls, shown } = await mountList(2);
        db.ids = db.ids.filter((id) => id !== 3);
        controls.removeItem(3);

        request.mockRejectedValueOnce(new Error("offline"));
        expect(await list.loadMore()).toBe("error");
        expect(await list.loadMore()).toBe("ok");
        expect(shown()).toEqual(db.ids.slice(0, 15));
    });

    it("sends nothing more once the list starts over", async () => {
        const db = { ids: ids(1, 20) };
        serve(db);
        const { list, controls, shown } = await mountList(2);
        controls.removeItem(3);

        // The page read again never answers; the reload aborts it, as axios does.
        request.mockImplementationOnce(
            ((_url: string, config: { signal: AbortSignal }) =>
                new Promise((_, reject) =>
                    config.signal.addEventListener("abort", () => reject(new CanceledError()))
                )) as never
        );
        const more = list.loadMore();
        await list.reload();
        await more;
        expect(pages()).toEqual([2, 1]);
        expect(shown()).toEqual(ids(1, 5));
    });
});

describe("what starts the rows over", () => {
    const change = async (render: () => any, act: (wrapper: any) => unknown) => {
        const wrapper = mount(render, plugins());
        await flushPromises();
        request.mockClear();
        await act(wrapper);
        await flushPromises();
        wrapper.unmount();
        return urls();
    };

    it("goes to page 1 when a page is set together with it, whatever the order", async () => {
        const state = ref({ page: 2, role: "a" });
        const both = () => (state.value = { page: 3, role: "b" });
        const moves: number[] = [];
        const table = (props: Record<string, unknown>) => (
            <VqDataTable
                id="users"
                action="users"
                {...props}
                onUpdate:page={(page) => moves.push(page)}
            />
        );
        const params = () => ({ params: { role: state.value.role } });
        const page = () => ({ page: state.value.page });
        const start = () => (state.value = { page: 2, role: "a" });

        for (const render of [
            () => table({ ...params(), ...page() }),
            () => table({ ...page(), ...params() })
        ]) {
            start();
            expect(await change(render, both)).toEqual(["users?role=b&page=1&itemsPerPage=10"]);
        }
        start();
        const filtered = () => [
            <VqTableFilter id="users">
                <VqTextField name="q" />
            </VqTableFilter>,
            table(page())
        ];
        const typed = await change(filtered, (wrapper) => {
            wrapper.find("input").setValue("x");
            state.value.page = 3;
        });
        expect(typed).toEqual(["users?q=x&page=1&itemsPerPage=10"]);
        expect(moves).toEqual([1, 1, 1]);
    });

    it("sends nothing for a change that leaves the query as it was", async () => {
        const params = ref<Record<string, unknown>>({ role: "a" });
        const sent = await change(
            () => <VqDataTable action="users" params={params.value} />,
            () => (params.value = { role: "a", status: null, name: "" })
        );
        expect(sent).toEqual([]);
    });

    it("reaches every table and list with the id", async () => {
        const render = () => [
            <VqDataTable id="users" action="wide" />,
            <VqList id="users" action="narrow" />
        ];
        const sent = await change(render, () => useVqListControls("users").reload());
        expect(sent.map((url) => url.split("?")[0])).toEqual(["wide", "narrow"]);
    });
});

describe("reload() while a change waits for filter-debounce", () => {
    const mountFiltered = async (search = ref("")) => {
        fakeTimers();
        const selected = ref([1, 2]);
        const wrapper = mount(
            () => [
                <VqTableFilter id="users">
                    <VqTextField name="name" />
                </VqTableFilter>,
                <VqDataTable
                    id="users"
                    action="users"
                    headers={headers}
                    page={3}
                    search={search.value}
                    filterDebounce={40}
                    showSelect
                    modelValue={selected.value}
                    onUpdate:modelValue={(value: any) => (selected.value = value)}
                />
            ],
            plugins()
        );
        await flushPromises();
        request.mockClear();
        const reload = async () => {
            useVqListControls("users").reload();
            await flushPromises();
            await wait(80);
            await flushPromises();
        };
        return { wrapper, selected, reload };
    };

    it("goes to page 1 without the selection, once, for a filter", async () => {
        const { wrapper, selected, reload } = await mountFiltered();
        await wrapper.find("input").setValue("ann");
        await reload();
        expect(urls()).toEqual(["users?name=ann&page=1&itemsPerPage=10"]);
        expect(selected.value).toEqual([]);

        // Nothing waits any more: the next one stays on its page.
        selected.value = [4];
        await reload();
        expect(urls()).toHaveLength(2);
        expect(selected.value).toEqual([4]);
    });

    it("goes to page 1 without the selection, once, for search", async () => {
        const search = ref("");
        const { selected, reload } = await mountFiltered(search);
        search.value = "ann";
        await nextTick();
        await reload();
        expect(urls()).toEqual(["users?search=ann&page=1&itemsPerPage=10"]);
        expect(selected.value).toEqual([]);
    });
});
