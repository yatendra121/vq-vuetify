import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";
import { ref } from "vue";
import { VInfiniteScroll } from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqAutocomplete,
    VqDataTable,
    VqDataTableItemAction,
    VqList,
    VqTableFilter,
    VqTextField,
    useVqListControls
} from "../../..";
import type { VqList as VqListInstance } from "../VqList";

type Defaults = NonNullable<NonNullable<Parameters<typeof createVuetify>[0]>["defaults"]>;

const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 30));
    await flushPromises();
};
const rows = (n: number, total = n) => ({
    data: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `n${i + 1}` })),
    total
});
const headers = [{ title: "Name", key: "name" }];
const button = (wrapper: { findAll: (s: string) => any[] }, label: string) =>
    wrapper.findAll(".v-btn").find((b: { text: () => string }) => b.text() === label);

describe("load errors and selection", () => {
    const plugins = (defaults: Defaults = {}) => {
        const pinia = createPinia();
        setActivePinia(pinia);
        return {
            global: { plugins: [createVuetify({ defaults }), pinia] },
            attachTo: document.body
        };
    };

    beforeEach(() => {
        vi.mocked(useAsyncAxios).mockReset();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = "";
    });

    // The button of Vuetify's VEmptyState: it looks like the app's other buttons, and has a
    // colour of its own, without which a flat one would look like plain text.
    const all = { VBtn: { variant: "flat", size: "large" } } as const;
    // Inside VEmptyState it is this button only, not the app's own ones in the rows.
    const own = {
        VBtn: { size: "small" },
        VEmptyState: { color: "info", VBtn: { variant: "outlined" } }
    } as const;
    describe.each<[string, () => JSX.Element, Defaults]>([
        [
            "VqDataTable",
            () => <VqDataTable action="users" headers={headers} />,
            { VqDataTable: own }
        ],
        ["VqList", () => <VqList action="users" />, { VqList: own }],
        [
            "VqAutocomplete",
            () => <VqAutocomplete name="user" action="users" {...{ menu: true }} />,
            // Vuetify gives what is in a menu only the defaults inside VMenu's.
            { VqAutocomplete: { VMenu: own } }
        ]
    ])("the Retry button of %s", (_name, render, nested) => {
        const flat = "v-btn--variant-flat";
        it.each<[string, Defaults, string[]]>([
            ["without defaults", {}, ["v-btn--variant-elevated", "bg-surface-variant"]],
            ["with the app's", all, [flat, "v-btn--size-large", "bg-surface-variant"]],
            [
                "with its own",
                { ...all, ...nested },
                ["v-btn--variant-outlined", "v-btn--size-small", "text-info"]
            ]
        ])("%s", async (_with, defaults, look) => {
            vi.mocked(useAsyncAxios).mockRejectedValue(new Error("Network Error") as never);
            mount(render, plugins(defaults));
            await settle();
            const retry = [...document.querySelectorAll(".v-btn")].find(
                (btn) => btn.textContent === "Retry"
            )!;
            expect([...retry.classList]).toEqual(expect.arrayContaining(look));
        });
    });

    describe("VqDataTable after a failed load", () => {
        it("shows the error with a retry button instead of No data available", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("Network Error") as never);
            const wrapper = mount(
                () => <VqDataTable action="users" headers={headers} />,
                plugins()
            );
            await settle();

            expect(wrapper.text()).toContain("Something went wrong. Please try again.");
            expect(wrapper.text()).not.toContain("No data available");

            vi.mocked(useAsyncAxios).mockResolvedValue(rows(2) as never);
            await button(wrapper, "Retry")!.trigger("click");
            await settle();
            expect(wrapper.findAll("tbody tr").map((tr) => tr.text())).toEqual(["n1", "n2"]);
            expect(button(wrapper, "Retry")).toBeUndefined();
        });

        it("drops the rows of the previous page", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValueOnce(rows(10, 30) as never);
            const pageNo = ref(1);
            const wrapper = mount(
                () => <VqDataTable action="users" headers={headers} page={pageNo.value} />,
                plugins()
            );
            await settle();
            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("boom") as never);
            pageNo.value = 2;
            await settle();
            expect(wrapper.text()).not.toContain("n1");
            expect(button(wrapper, "Retry")).toBeTruthy();
        });

        it("renders the error slot instead, with error and retry", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("boom") as never);
            const wrapper = mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        v-slots={{
                            error: ({ error, retry }: { error: unknown; retry: () => void }) => (
                                <button class="mine" onClick={retry}>
                                    {(error as Error).message}
                                </button>
                            )
                        }}
                    />
                ),
                plugins()
            );
            await settle();
            expect(wrapper.find(".mine").text()).toBe("boom");

            vi.mocked(useAsyncAxios).mockResolvedValue(rows(1) as never);
            await wrapper.find(".mine").trigger("click");
            await settle();
            expect(vi.mocked(useAsyncAxios)).toHaveBeenCalledTimes(2);
        });
    });

    describe("VqDataTable selection", () => {
        const mountTable = (extra: Record<string, unknown> = {}) => {
            const selected = ref<unknown[]>([1, 2]);
            const search = ref("");
            const pageNo = ref(1);
            const wrapper = mount(
                () => (
                    <VqDataTable
                        id="t"
                        action="users"
                        headers={headers}
                        showSelect
                        search={search.value}
                        page={pageNo.value}
                        modelValue={selected.value}
                        {...{
                            "onUpdate:modelValue": (v: unknown) => (selected.value = v as unknown[])
                        }}
                        {...extra}
                    />
                ),
                plugins()
            );
            return { wrapper, selected, search, pageNo };
        };

        beforeEach(() => vi.mocked(useAsyncAxios).mockResolvedValue(rows(10, 30) as never));

        it("is kept across pages", async () => {
            const { selected, pageNo } = mountTable();
            await settle();
            pageNo.value = 2;
            await settle();
            expect(selected.value).toEqual([1, 2]);
        });

        it("is cleared when search changes the rows", async () => {
            const { selected, search } = mountTable();
            await settle();
            search.value = "ann";
            await settle();
            expect(selected.value).toEqual([]);
        });

        it("emits nothing when no row was selected", async () => {
            const { search, wrapper } = mountTable({ modelValue: [] });
            await settle();
            search.value = "ann";
            await settle();
            expect(wrapper.findComponent(VqDataTable).emitted("update:modelValue")).toBeUndefined();
        });

        it("is kept with keep-selection", async () => {
            const { selected, search } = mountTable({ keepSelection: true });
            await settle();
            search.value = "ann";
            await settle();
            expect(selected.value).toEqual([1, 2]);
        });

        it("is cleared by a filter change, not by the filter's first values", async () => {
            const selected = ref<unknown[]>([3]);
            const wrapper = mount(
                () => (
                    <div>
                        <VqDataTable
                            id="t"
                            action="users"
                            headers={headers}
                            showSelect
                            modelValue={selected.value}
                            {...{
                                "onUpdate:modelValue": (v: unknown) =>
                                    (selected.value = v as unknown[])
                            }}
                        />
                        <VqTableFilter id="t" initialValues={{ q: "x" }}>
                            <VqTextField name="q" />
                        </VqTableFilter>
                    </div>
                ),
                plugins()
            );
            await settle();
            expect(selected.value).toEqual([3]);

            await wrapper.find("form input").setValue("y");
            await settle();
            expect(selected.value).toEqual([]);
        });

        it("shows the selection its parent sets, and none for null", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(rows(2) as never);
            const selected = ref<number[] | null>([]);
            const wrapper = mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        showSelect
                        modelValue={selected.value as number[]}
                    />
                ),
                plugins()
            );
            await settle();
            const checked = () =>
                wrapper
                    .findAll("tbody .v-selection-control input")
                    .map((i) => (i.element as HTMLInputElement).checked);
            expect(checked()).toEqual([false, false]);

            selected.value = [2];
            await settle();
            expect(checked()).toEqual([false, true]);

            selected.value = null;
            await settle();
            expect(checked()).toEqual([false, false]);
        });

        it("works without v-model", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(rows(2) as never);
            const search = ref("");
            const wrapper = mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={headers}
                        showSelect
                        search={search.value}
                    />
                ),
                plugins()
            );
            await settle();
            await wrapper.findAll("tbody .v-selection-control input")[0].trigger("click");
            await settle();
            expect(wrapper.findAll("tbody .v-selection-control--dirty")).toHaveLength(1);

            search.value = "n";
            await settle();
            expect(wrapper.findAll("tbody .v-selection-control--dirty")).toHaveLength(0);
        });
    });

    describe("VqList after a failed load", () => {
        it("shows the error with a retry button in place of Load more", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValueOnce(rows(2, 4) as never);
            const wrapper = mount(() => <VqList action="posts" itemsPerPage={2} />, plugins());
            await settle();

            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("boom") as never);
            await button(wrapper, "Load more")!.trigger("click");
            await settle();
            expect(wrapper.text()).toContain("Something went wrong. Please try again.");
            expect(button(wrapper, "Load more")).toBeUndefined();

            vi.mocked(useAsyncAxios).mockResolvedValueOnce(rows(2, 4) as never);
            await button(wrapper, "Retry")!.trigger("click");
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls.map(([u]) => String(u))).toEqual([
                "posts?page=1&itemsPerPage=2",
                "posts?page=2&itemsPerPage=2",
                "posts?page=2&itemsPerPage=2"
            ]);
            expect(button(wrapper, "Retry")).toBeUndefined();
        });

        it("retries the first page when it failed", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("boom") as never);
            const wrapper = mount(() => <VqList action="posts" />, plugins());
            await settle();
            expect(wrapper.text()).not.toContain("No data available");

            vi.mocked(useAsyncAxios).mockResolvedValueOnce(rows(1) as never);
            await button(wrapper, "Retry")!.trigger("click");
            await settle();
            expect(vi.mocked(useAsyncAxios)).toHaveBeenCalledTimes(2);
            expect(String(vi.mocked(useAsyncAxios).mock.calls[1][0])).toContain("page=1");
        });

        it("in infinite mode shows the same error through VInfiniteScroll", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValue(new Error("boom") as never);
            const wrapper = mount(() => <VqList action="posts" infinite />, plugins());
            await settle();
            // jsdom has no intersections: ask for the page as VInfiniteScroll would.
            const done = vi.fn();
            wrapper.findComponent(VInfiniteScroll).vm.$emit("load", { side: "end", done });
            await settle();
            expect(done).toHaveBeenCalledWith("error");

            const onClick = vi.fn();
            const errorSlot = wrapper.findComponent(VInfiniteScroll).vm.$slots.error!;
            const shown = mount(() => errorSlot({ side: "end", props: { onClick } }), {
                global: { plugins: [createVuetify()] }
            });
            expect(shown.text()).toContain("Something went wrong. Please try again.");
            await shown.find(".v-btn").trigger("click");
            expect(onClick).toHaveBeenCalled();
        });

        it("drops the rows of the old params when the first page for new ones fails", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValueOnce(rows(2) as never);
            const params = ref({ status: "open" });
            const wrapper = mount(
                () => <VqList action="posts" params={params.value} itemTitle="name" />,
                plugins()
            );
            await settle();
            expect(wrapper.text()).toContain("n1");

            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("boom") as never);
            params.value = { status: "closed" };
            await settle();
            expect(wrapper.text()).not.toContain("n1");
            expect(wrapper.text()).toContain("Something went wrong. Please try again.");
            // Not finished: the retry asks for the first page again.
            expect(wrapper.text()).not.toContain("No data available");
        });

        it("in infinite mode doesn't reset the scroll after a failed reload", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValueOnce(rows(2, 9) as never);
            const list = ref<VqListInstance>();
            const wrapper = mount(() => <VqList ref={list} action="posts" infinite />, plugins());
            await settle();
            const reset = vi.spyOn(wrapper.findComponent(VInfiniteScroll).vm as any, "reset");
            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("boom") as never);
            await list.value!.reload();
            expect(reset).not.toHaveBeenCalled();
        });
    });

    it("VqList clears v-model:selected when search changes", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue(rows(2) as never);
        const selected = ref<unknown[]>([1]);
        const search = ref("");
        mount(
            () => (
                <VqList
                    action="posts"
                    search={search.value}
                    selected={selected.value}
                    {...{ "onUpdate:selected": (v: unknown) => (selected.value = v as unknown[]) }}
                />
            ),
            plugins()
        );
        await settle();
        search.value = "x";
        await settle();
        expect(selected.value).toEqual([]);
    });

    describe("removed rows leave the selection", () => {
        const mountWithActions = (method?: string, extra: Record<string, unknown> = {}) => {
            const selected = ref<unknown[]>([1, 2, 3]);
            mount(
                () => (
                    <VqDataTable
                        id="t"
                        action="users"
                        headers={[{ title: "Actions", key: "actions" }]}
                        showSelect
                        modelValue={selected.value}
                        {...{
                            "onUpdate:modelValue": (v: unknown) => (selected.value = v as unknown[])
                        }}
                        {...extra}
                        v-slots={{
                            "item.actions": ({ item }: { item: { id: number } }) => (
                                <VqDataTableItemAction
                                    class={`act-${item.id}`}
                                    action="users"
                                    itemId={item.id}
                                    method={method}
                                />
                            )
                        }}
                    />
                ),
                plugins()
            );
            return selected;
        };
        const confirmAction = async (rowId: number) => {
            document.body.querySelector<HTMLElement>(`.act-${rowId}`)!.click();
            await settle();
            vi.mocked(useAsyncAxios).mockResolvedValueOnce({ message: "Done" } as never);
            Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
                .find((b) => b.textContent?.trim() === "Confirm")!
                .click();
            await settle();
        };

        beforeEach(() => vi.mocked(useAsyncAxios).mockResolvedValue(rows(3) as never));

        it("drops a row VqDataTableItemAction deleted", async () => {
            const selected = mountWithActions();
            await settle();
            await confirmAction(2);
            expect(selected.value).toEqual([1, 3]);
        });

        it("keeps the row for another method, such as a status change", async () => {
            const selected = mountWithActions("PUT");
            await settle();
            await confirmAction(2);
            expect(selected.value).toEqual([1, 2, 3]);
        });

        it("drops a row useVqListControls removed, by its id loosely", async () => {
            const selected = mountWithActions();
            await settle();
            useVqListControls("t").removeItem("3");
            await settle();
            expect(selected.value).toEqual([1, 2]);
        });

        it("drops it from a VqList's selection too", async () => {
            const selected = ref<unknown[]>([1, 2]);
            mount(
                () => (
                    <VqList
                        id="l"
                        action="posts"
                        selected={selected.value}
                        {...{
                            "onUpdate:selected": (v: unknown) => (selected.value = v as unknown[])
                        }}
                    />
                ),
                plugins()
            );
            await settle();
            useVqListControls("l").removeItem(1);
            await settle();
            expect(selected.value).toEqual([2]);
        });

        const uuids = [
            { id: 1, uuid: "a" },
            { id: 2, uuid: "b" }
        ];
        it.each([
            ["the row's item-value", { itemValue: "uuid" }, ["a", "b"], 1, ["b"]],
            ["return-object rows by id", { returnObject: true }, uuids, 2, [uuids[0]]],
            [
                "return-object rows by item-value",
                { itemValue: "uuid", returnObject: true },
                uuids,
                "b",
                [uuids[0]]
            ],
            ["nothing for a row that isn't selected", {}, [2], 1, [2]]
        ])("drops %s", async (_name, attrs, start, removed, left) => {
            vi.mocked(useAsyncAxios).mockImplementation((async () => ({
                data: uuids.map((row) => ({ ...row })),
                total: 2
            })) as never);
            const selected = ref<unknown[]>(start);
            mount(
                () => (
                    <VqDataTable
                        id="t"
                        action="users"
                        headers={headers}
                        showSelect
                        modelValue={selected.value}
                        onUpdate:modelValue={(v: any) => (selected.value = v)}
                        {...attrs}
                    />
                ),
                plugins()
            );
            await settle();
            useVqListControls("t").removeItem(removed);
            await settle();
            expect(selected.value).toEqual(left);
        });

        it("drops several rows removed one after the other", async () => {
            const selected = mountWithActions();
            await settle();
            useVqListControls("t").removeItem(1);
            useVqListControls("t").removeItem(3);
            await settle();
            expect(selected.value).toEqual([2]);
        });

        it("drops a selected row of another page", async () => {
            const selected = mountWithActions();
            selected.value = [1, 40];
            await settle();
            useVqListControls("t").removeItem(40);
            await settle();
            expect(selected.value).toEqual([1]);
        });
    });
});
