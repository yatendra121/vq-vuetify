import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { defineComponent, h, ref } from "vue";
import { object, string } from "yup";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqDataTable,
    VqForm,
    VqList,
    VqSerialNo,
    VqSubmitBtn,
    VqTextField,
    collectVqHeaders,
    useMessageInstance,
    useVqDataTable,
    useVqForm,
    useVqList,
    type VqFormSlotProps
} from "..";
import { useMessageStore } from "../stores/message";

// vee-validate debounces schema validation past what flushPromises waits.
const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 20));
    await flushPromises();
};

describe("component API", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;
    const global = () => ({ plugins: [vuetify, pinia] });

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    describe("VqForm template ref", () => {
        const schema = object({ email: string().required("Email is required") });
        const mountForm = () => {
            const form = ref<VqForm>();
            const wrapper = mount(
                () => (
                    <VqForm
                        ref={form}
                        action="users"
                        validationSchema={schema}
                        initialValues={{ email: "a@b.c" }}
                    >
                        <VqTextField name="email" />
                    </VqForm>
                ),
                { global: global() }
            );
            return { wrapper, form };
        };

        it("submit() validates and sends the values", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ message: "ok" } as never);
            const { form } = mountForm();
            await form.value!.submit();
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls[0]).toEqual([
                "users",
                expect.objectContaining({ data: { email: "a@b.c" } })
            ]);
        });

        it("validate() shows errors and resetValidation() clears them, keeping values", async () => {
            const { wrapper, form } = mountForm();
            form.value!.setFieldValue("email", "");
            const result = await form.value!.validate();
            await settle();
            expect(result.valid).toBe(false);
            expect(form.value!.errors.email).toBe("Email is required");
            expect(wrapper.text()).toContain("Email is required");

            form.value!.resetValidation();
            await flushPromises();
            expect(wrapper.text()).not.toContain("Email is required");
            expect(form.value!.values.email).toBe("");
        });

        it("reset() restores the initial values", async () => {
            const { wrapper, form } = mountForm();
            await wrapper.find("input").setValue("changed");
            form.value!.reset();
            await flushPromises();
            expect(wrapper.find("input").element.value).toBe("a@b.c");
        });
    });

    describe("VqForm on Vuetify's VForm", () => {
        const mountForm = (props: Record<string, unknown>) =>
            mount(
                () => (
                    <div>
                        <VqForm id="f" action="users" initialValues={{ name: "Ann" }} {...props}>
                            <VqTextField name="name" />
                            <VqSubmitBtn />
                            <button type="reset" class="reset">
                                Reset
                            </button>
                        </VqForm>
                        <VqSubmitBtn form="f" class="outside" />
                    </div>
                ),
                { global: global(), attachTo: document.body }
            );

        it("renders a v-form", () => {
            const wrapper = mountForm({});
            expect(wrapper.find("form").classes()).toContain("v-form");
            wrapper.unmount();
        });

        it("disabled disables its fields and submit buttons, and blocks submitting", async () => {
            const wrapper = mountForm({ disabled: true });
            await flushPromises();
            expect(wrapper.find("input").attributes("disabled")).toBeDefined();
            expect(
                wrapper.findAll("button[type=submit]").map((b) => b.attributes("disabled"))
            ).toEqual(["", ""]);

            await wrapper.find("form").trigger("submit");
            await settle();
            expect(useAsyncAxios).not.toHaveBeenCalled();
            wrapper.unmount();
        });

        it("readonly makes its fields read-only", async () => {
            const wrapper = mountForm({ readonly: true });
            expect(wrapper.find("input").attributes("readonly")).toBeDefined();
            wrapper.unmount();
        });

        it("a reset button restores the initial values", async () => {
            const wrapper = mountForm({});
            await wrapper.find("input").setValue("changed");
            await wrapper.find("form").trigger("reset");
            await flushPromises();
            expect(wrapper.find("input").element.value).toBe("Ann");
            wrapper.unmount();
        });
    });

    describe("form slot props", () => {
        it("VqForm passes values, errors, meta and loading", async () => {
            let last: VqFormSlotProps | undefined;
            let finish!: (v: unknown) => void;
            vi.mocked(useAsyncAxios).mockReturnValue(new Promise((r) => (finish = r)) as never);
            const wrapper = mount(VqForm, {
                props: { action: "users", initialValues: { name: "Ann" } },
                slots: {
                    default: (props: VqFormSlotProps) => {
                        last = props;
                        return <VqTextField name="name" />;
                    }
                },
                global: global()
            });
            await flushPromises();
            expect(last).toMatchObject({ values: { name: "Ann" }, errors: {}, loading: false });
            expect(last!.meta.dirty).toBe(false);

            await wrapper.find("form").trigger("submit");
            await settle();
            expect(last!.loading).toBe(true);
            finish({ message: "ok" });
            await settle();
            expect(last!.loading).toBe(false);
        });

        it("useVqForm's form component passes them too", async () => {
            let last: VqFormSlotProps | undefined;
            mount(
                defineComponent({
                    setup() {
                        const { wrapper: Form } = useVqForm({ initialValues: { name: "Bob" } });
                        return () =>
                            h(
                                Form,
                                { action: "users" },
                                {
                                    default: (props: VqFormSlotProps) => {
                                        last = props;
                                        return h(VqTextField, { name: "name" });
                                    }
                                }
                            );
                    }
                }),
                { global: global() }
            );
            await flushPromises();
            expect(last).toMatchObject({ values: { name: "Bob" }, loading: false });
        });
    });

    describe("reload()", () => {
        const page = { data: [{ id: 1 }], total: 30 };

        it("VqDataTable fetches the current page again", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page as never);
            const table = ref<VqDataTable>();
            mount(() => <VqDataTable ref={table} action="users" page={2} />, { global: global() });
            await flushPromises();
            const calls = vi.mocked(useAsyncAxios).mock.calls.length;

            await table.value!.reload();
            expect(vi.mocked(useAsyncAxios).mock.calls.length).toBe(calls + 1);
            expect(vi.mocked(useAsyncAxios).mock.calls.at(-1)![0]).toContain("page=2");
        });

        it("VqList fetches from the first page; loadMore() appends the next", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page as never);
            const list = ref<VqList>();
            mount(() => <VqList ref={list} action="posts" />, { global: global() });
            await flushPromises();

            list.value!.loadMore();
            await flushPromises();
            expect(vi.mocked(useAsyncAxios).mock.calls.at(-1)![0]).toContain("page=2");

            list.value!.reload();
            await flushPromises();
            expect(vi.mocked(useAsyncAxios).mock.calls.at(-1)![0]).toContain("page=1");
        });
    });

    describe("typed helpers", () => {
        // Item types exist only for the type checker: the helpers return the components.
        it("useVqList and useVqDataTable return VqList and VqDataTable", () => {
            expect(useVqList<{ id: number }>()).toBe(VqList);
            expect(useVqDataTable<{ id: number }>()).toBe(VqDataTable);
        });

        it("useVqDataTable's component loads and renders typed rows", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: [{ id: 1, name: "Ann" }] } as never);
            const UserTable = useVqDataTable<{ id: number; name: string }>();
            const wrapper = mount(
                () => (
                    <UserTable
                        action="users"
                        headers={[{ title: "Name", key: "name" }]}
                        v-slots={{
                            "item.name": ({ item }: { item: { name: string } }) => (
                                <b>{item.name.toUpperCase()}</b>
                            )
                        }}
                    />
                ),
                { global: global() }
            );
            await flushPromises();
            expect(wrapper.find("tbody b").text()).toBe("ANN");
        });
    });

    describe("VqSerialNo and collectVqHeaders", () => {
        it("collectVqHeaders prepends an unsortable # column, keeping the app's keys", () => {
            const headers = [{ title: "Name", key: "name", align: "end" as const, extra: 1 }];
            expect(collectVqHeaders(headers)).toEqual([
                { title: "#", sortable: false },
                { title: "Name", key: "name", align: "end", extra: 1 }
            ]);
            // The app's array is left as it was.
            expect(headers).toHaveLength(1);
        });

        it("VqSerialNo renders its index in a cell, for a custom item slot", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({
                data: [{ name: "a" }, { name: "b" }],
                total: 2
            } as never);
            const wrapper = mount(
                () => (
                    <VqDataTable
                        action="users"
                        headers={collectVqHeaders([{ title: "Name", key: "name" }])}
                        v-slots={{
                            item: ({ item, index }: { item: { name: string }; index: number }) => (
                                <tr>
                                    <VqSerialNo index={index + 1} />
                                    <td>{item.name}</td>
                                </tr>
                            )
                        }}
                    />
                ),
                { global: global() }
            );
            await flushPromises();

            expect(wrapper.findAll("thead th").map((th) => th.text())).toEqual(["#", "Name"]);
            const rows = wrapper
                .findAll("tbody tr")
                .map((tr) => tr.findAll("td").map((td) => td.text()));
            expect(rows).toEqual([
                ["1", "a"],
                ["2", "b"]
            ]);
        });
    });

    it("useMessageInstance has an info message", () => {
        useMessageInstance().info("Heads up");
        expect(useMessageStore().items.at(-1)).toMatchObject({
            message: "Heads up",
            color: "info"
        });
    });
});
