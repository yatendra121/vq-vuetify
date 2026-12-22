import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { VDataTableServer, VList } from "vuetify/components";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqDataTable, VqList, useVqListControls } from "../..";

const request = vi.mocked(useAsyncAxios);

describe("useVqListControls", () => {
    const plugins = () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        return { global: { plugins: [createVuetify(), pinia] } };
    };
    // The rows the component passes to the VDataTableServer or VList it renders.
    const mountRows = async (
        Component: typeof VqDataTable | typeof VqList,
        rows: unknown[],
        attrs: Record<string, unknown> = {}
    ) => {
        request.mockResolvedValue({ data: rows, total: 20 } as never);
        const wrapper = mount(Component as typeof VqDataTable, {
            props: { id: "users", action: "users" },
            attrs,
            ...plugins()
        });
        await flushPromises();
        const Inner = Component === VqDataTable ? VDataTableServer : VList;
        const inner = () => wrapper.findComponent(Inner as typeof VDataTableServer);
        return { wrapper, shown: () => inner().props("items"), inner };
    };

    let error: ReturnType<typeof vi.spyOn>;
    let warn: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        request.mockReset();
        error = vi.spyOn(console, "error").mockImplementation(() => {});
        warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    describe.each([
        ["VqDataTable", VqDataTable],
        ["VqList", VqList]
    ] as const)("on a %s", (_name, Component) => {
        it("replaces a row, or sets one of its keys", async () => {
            const { shown } = await mountRows(Component, [
                { id: 1, name: "ann", active: false },
                { id: 2, name: "bob", active: false }
            ]);
            const users = useVqListControls("users");
            users.updateItem(1, { id: 1, name: "amy" });
            users.updateItem(2, "active", true);
            await flushPromises();
            expect(shown()).toEqual([
                { id: 1, name: "amy" },
                { id: 2, name: "bob", active: true }
            ]);
        });

        it('matches ids loosely: a route\'s "7" finds id 7', async () => {
            const { shown } = await mountRows(Component, [
                null,
                { name: "no id" },
                { id: 7, name: "ann" }
            ]);
            const users = useVqListControls("users");
            users.updateItem("7", "name", "bob");
            await flushPromises();
            expect(shown()![2]).toEqual({ id: 7, name: "bob" });
            users.removeItem("7");
            await flushPromises();
            expect(shown()).toHaveLength(2);
            expect(error).not.toHaveBeenCalled();
        });

        it("logs an error for an id no loaded row has, and changes nothing", async () => {
            const rows = [{ id: 1 }, { id: 2 }];
            const { shown } = await mountRows(Component, rows);
            const users = useVqListControls("users");
            for (const act of [
                () => users.updateItem("nope", "name", "bob"),
                () => users.removeItem("nope")
            ]) {
                error.mockClear();
                act();
                await flushPromises();
                expect(error).toHaveBeenCalledExactlyOnceWith(
                    '[@qnx/vuetify] No loaded row has id "nope" in the list "users".'
                );
            }
            expect(shown()).toEqual(rows);
        });

        it("finds rows by item-value, then by id", async () => {
            const { shown } = await mountRows(
                Component,
                [
                    { id: 1, uuid: "a" },
                    { id: 2, uuid: "b" },
                    { id: 3, uuid: "c" }
                ],
                { "item-value": "uuid" }
            );
            const users = useVqListControls("users");
            users.removeItem("b");
            users.removeItem(3);
            await flushPromises();
            expect(shown()).toEqual([{ id: 1, uuid: "a" }]);
        });

        it("stops controlling it once it unmounts", async () => {
            const { wrapper } = await mountRows(Component, [{ id: 1 }]);
            wrapper.unmount();
            request.mockClear();
            useVqListControls("users").reload();
            await flushPromises();
            expect(request).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('the id "users"'));
        });
    });

    it("lowers a table's total with each removed row", async () => {
        const { inner } = await mountRows(VqDataTable, [{ id: 1 }, { id: 2 }]);
        useVqListControls("users").removeItem(1);
        await flushPromises();
        expect(inner().props("itemsLength")).toBe(19);
    });

    it("says so when no table or list has that id", () => {
        plugins();
        const users = useVqListControls("usres");
        for (const act of [
            users.reload,
            users.reset,
            () => users.updateItem(1, {}),
            () => users.removeItem(1)
        ]) {
            warn.mockClear();
            error.mockClear();
            act();
            const said = [...warn.mock.calls, ...error.mock.calls].flat();
            expect(said).toEqual([expect.stringContaining('"usres"')]);
        }
    });
});
