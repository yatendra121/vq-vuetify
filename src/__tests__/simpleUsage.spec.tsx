import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { createApp, defineComponent, h } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import VqVuetify, {
    VqDataTable,
    VqDataTableItemAction,
    VqForm,
    VqList,
    VqTextField,
    resetVqLocale,
    useVqForm,
    useVqListControls
} from "..";
import VqIntegrations, { VqTextEditor } from "../integrations";
import { config as editorConfig } from "../integrations/tinymce/config";

const page = (items: unknown[], total: number) => ({ data: items, total });
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => decodeURIComponent(url));

// The defaults that let an app skip the setup and ids it doesn't need.
describe("simple usage", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;
    const plugins = () => ({ global: { plugins: [vuetify, pinia] } });

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue(page([], 0) as never);
    });

    afterEach(() => {
        document.body.innerHTML = "";
        resetVqLocale();
    });

    describe("the plugin", () => {
        it("installs Pinia when the app has none", () => {
            const app = createApp({});
            app.use(VqVuetify);
            expect(app.config.globalProperties.$pinia).toBeDefined();
        });

        it("keeps the app's own Pinia", () => {
            const app = createApp({});
            const own = createPinia();
            app.use(own).use(VqVuetify);
            expect(app.config.globalProperties.$pinia).toBe(own);
        });

        it("integrations register VqTextEditor, with the TinyMCE base URL as an option", () => {
            const before = editorConfig.baseUrl;
            const app = createApp({}).use(VqIntegrations, { baseUrl: "/tinymce" });
            expect(app.component("VqTextEditor")).toBe(VqTextEditor);
            expect(editorConfig.baseUrl).toBe("/tinymce");
            editorConfig.baseUrl = before;
        });
    });

    describe("ids are optional", () => {
        it("VqForm submits without an id", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ message: "ok" } as never);
            const wrapper = mount(VqForm, {
                props: { action: "users" },
                slots: { default: () => <VqTextField name="email" /> },
                ...plugins()
            });

            expect(wrapper.find("form").attributes("id")).toMatch(/^vq-form-/);
            await wrapper.find("form").trigger("submit");
            await flushPromises();
            await new Promise((r) => setTimeout(r, 20));

            expect(urls()).toEqual(["users"]);
            expect(wrapper.emitted("success")).toHaveLength(1);
        });

        it("useVqForm needs no options", () => {
            const wrapper = mount(
                defineComponent({
                    setup() {
                        const { wrapper: Form } = useVqForm();
                        return () => h(Form, { action: "users" });
                    }
                }),
                plugins()
            );
            expect(wrapper.find("form").attributes("id")).toMatch(/^vq-form-/);
        });

        it("two tables without ids keep separate rows", async () => {
            vi.mocked(useAsyncAxios).mockImplementation(((url: string) =>
                Promise.resolve(page([{ id: url.split("?")[0] }], 1))) as never);
            const wrapper = mount(
                () => (
                    <div>
                        <VqDataTable action="a" headers={[{ title: "Id", key: "id" }]} />
                        <VqDataTable action="b" headers={[{ title: "Id", key: "id" }]} />
                    </div>
                ),
                plugins()
            );
            await flushPromises();

            const cells = wrapper.findAll("tbody td").map((td) => td.text());
            expect(cells).toEqual(["a", "b"]);
        });

        it("VqDataTableItemAction reloads the table it is in", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 7 }], 1) as never);
            mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={[{ title: "Actions", key: "actions" }]}
                        v-slots={{
                            "item.actions": ({ item }: { item: { id: number } }) => (
                                <VqDataTableItemAction action="users/delete" itemId={item.id} />
                            )
                        }}
                    />
                ),
                { ...plugins(), attachTo: document.body }
            );
            await flushPromises();
            const before = urls().length;

            document.body.querySelector<HTMLElement>("tbody .v-btn")!.click();
            await flushPromises();
            vi.mocked(useAsyncAxios).mockResolvedValueOnce({ message: "Done" } as never);
            Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
                .find((b) => b.textContent?.trim() === "Confirm")!
                .click();
            await flushPromises();

            expect(urls()[before]).toBe("users/delete/7");
            expect(urls().length).toBe(before + 2);
        });
    });

    describe("VqDataTable serial-no", () => {
        it("numbers rows across pages in a first # column", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(
                page([{ name: "a" }, { name: "b" }], 30) as never
            );
            const wrapper = mount(VqDataTable, {
                props: {
                    action: "users",
                    page: 2,
                    itemsPerPage: 10,
                    serialNo: true,
                    headers: [{ title: "Name", key: "name" }]
                } as never,
                ...plugins()
            });
            await flushPromises();

            expect(wrapper.findAll("thead th").map((th) => th.text())).toEqual(["#", "Name"]);
            const rows = wrapper
                .findAll("tbody tr")
                .map((tr) => tr.findAll("td").map((td) => td.text()));
            expect(rows).toEqual([
                ["11", "a"],
                ["12", "b"]
            ]);
        });

        it("numbers from 1 when one page shows every row (items-per-page -1)", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(
                page([{ name: "a" }, { name: "b" }], 2) as never
            );
            const wrapper = mount(VqDataTable, {
                props: {
                    action: "users",
                    page: 3,
                    itemsPerPage: -1,
                    serialNo: true,
                    headers: [{ title: "Name", key: "name" }]
                } as never,
                ...plugins()
            });
            await flushPromises();

            const serials = wrapper.findAll("tbody tr").map((tr) => tr.find("td").text());
            expect(serials).toEqual(["1", "2"]);
        });

        it("keeps the number and column titles in the rows of a mobile table", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ name: "a" }], 30) as never);
            const wrapper = mount(VqDataTable, {
                props: {
                    action: "users",
                    page: 2,
                    serialNo: true,
                    mobile: true,
                    headers: [{ title: "Name", key: "name" }]
                } as never,
                ...plugins()
            });
            await flushPromises();
            const cells = wrapper.findAll("tbody .v-data-table__tr--mobile td");
            expect(cells.map((cell) => cell.text())).toEqual(["#11", "Namea"]);
        });

        it("leaves the headers alone when off", async () => {
            const wrapper = mount(VqDataTable, {
                props: { action: "users", headers: [{ title: "Name", key: "name" }] } as never,
                ...plugins()
            });
            await flushPromises();
            expect(wrapper.findAll("thead th").map((th) => th.text())).toEqual(["Name"]);
        });
    });

    describe("useVqListControls", () => {
        const mountUsers = async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(
                page(
                    [
                        { id: 1, name: "Ann" },
                        { id: 2, name: "Bob" }
                    ],
                    2
                ) as never
            );
            const wrapper = mount(VqList, {
                props: { id: "users", action: "users" },
                slots: {
                    default: ({ items }: { items: { id: number; name: string }[] }) =>
                        items.map((u) => <p>{u.name}</p>)
                },
                ...plugins()
            });
            await flushPromises();
            return wrapper;
        };
        const names = (wrapper: { findAll: (s: string) => { text: () => string }[] }) =>
            wrapper.findAll("p").map((p) => p.text());

        it("updates one key of a row", async () => {
            const wrapper = await mountUsers();
            useVqListControls<{ id: number; name: string }>("users").updateItem(1, "name", "Amy");
            await flushPromises();
            expect(names(wrapper)).toEqual(["Amy", "Bob"]);
        });

        it("replaces a row", async () => {
            const wrapper = await mountUsers();
            useVqListControls("users").updateItem(2, { id: 2, name: "Ben" });
            await flushPromises();
            expect(names(wrapper)).toEqual(["Ann", "Ben"]);
        });

        it("removes a row", async () => {
            const wrapper = await mountUsers();
            useVqListControls("users").removeItem(1);
            await flushPromises();
            expect(names(wrapper)).toEqual(["Bob"]);
        });

        it("reloads", async () => {
            await mountUsers();
            useVqListControls("users").reload();
            await flushPromises();
            expect(urls()).toHaveLength(2);
        });
    });

    describe("VqList load-more button", () => {
        const loadMoreBtns = (wrapper: { findAll: (s: string) => { text: () => string }[] }) =>
            wrapper.findAll(".v-btn").filter((b) => b.text() === "Load more");

        it("shows one by default, loads the next page and hides when finished", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }, { id: 2 }], 3) as never);
            const wrapper = mount(VqList, {
                props: { action: "posts", itemsPerPage: 2 },
                ...plugins()
            });
            await flushPromises();
            expect(loadMoreBtns(wrapper)).toHaveLength(1);

            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 3 }], 3) as never);
            await wrapper.find(".v-btn").trigger("click");
            await flushPromises();

            expect(urls()[1]).toContain("page=2");
            expect(loadMoreBtns(wrapper)).toHaveLength(0);
        });

        it("is left out with load-more-btn off", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 9) as never);
            const wrapper = mount(VqList, {
                props: { action: "posts", loadMoreBtn: false },
                ...plugins()
            });
            await flushPromises();
            expect(loadMoreBtns(wrapper)).toHaveLength(0);
        });

        it("gives way to a load-more slot", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ id: 1 }], 9) as never);
            const wrapper = mount(VqList, {
                props: { action: "posts" },
                slots: { "load-more": () => <span class="mine">more</span> },
                ...plugins()
            });
            await flushPromises();
            expect(wrapper.find(".mine").exists()).toBe(true);
            expect(loadMoreBtns(wrapper)).toHaveLength(0);
        });
    });

    it("VqDataTableItemAction sends DELETE with a Delete tooltip by default", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ message: "Done" } as never);
        const wrapper = mount(VqDataTableItemAction, {
            props: { action: "users", itemId: 3 },
            ...plugins(),
            attachTo: document.body
        });
        expect(wrapper.find(".v-btn").attributes("aria-label")).toBe("Delete");

        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();
        Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn"))
            .find((b) => b.textContent?.trim() === "Confirm")!
            .click();
        await flushPromises();

        expect(vi.mocked(useAsyncAxios).mock.calls[0]).toEqual([
            "users/3",
            expect.objectContaining({ method: "DELETE" })
        ]);
        wrapper.unmount();
    });
});
