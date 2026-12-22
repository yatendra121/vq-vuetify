import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqAutocomplete, VqDataTable, VqDataTableItemAction, VqForm, VqList } from "../../..";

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
