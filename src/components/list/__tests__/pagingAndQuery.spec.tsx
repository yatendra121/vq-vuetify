import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";
import { reactive } from "vue";
import { VDataTableServer } from "vuetify/components";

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
    useVqListControls
} from "../../..";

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
            "posts?draft=1&page=1&page_size=10",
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
