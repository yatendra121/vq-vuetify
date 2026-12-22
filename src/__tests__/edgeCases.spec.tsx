import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import {
    VAutocomplete,
    VDataTableServer,
    VMenu,
    VOtpInput,
    VTextField,
    VTimePicker
} from "vuetify/components";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { createApp, defineComponent, h, inject, ref } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqAutocomplete,
    VqCheckbox,
    VqDataTable,
    VqForm,
    VqList,
    VqOtpInput,
    VqTableFilter,
    VqTextField,
    VqTimePicker,
    useVqForm,
    useVqListControls
} from "..";
import VqIntegrations from "../integrations";
import { config as editorConfig, setConfig } from "../integrations/tinymce/config";
import { useAutoId, type VqListContext } from "../composables/context";
import { useVqText } from "../config/locale";
import { useFormStore } from "../stores/form";
import { useListDataStore } from "../stores/list";
import { useListFilterStore } from "../stores/listFilter";
import { httpError } from "./httpError";

// vee-validate debounces schema validation by 5ms.
const settle = async (ms = 20) => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, ms));
    await flushPromises();
};
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => decodeURIComponent(url));
const sentData = () => vi.mocked(useAsyncAxios).mock.calls.at(-1)![1]!.data;
const page = (rows: unknown[], total = rows.length) => ({ data: rows, total });

// Less common inputs and paths, each as an app meets it.
describe("edge cases", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;
    const plugins = () => ({ global: { plugins: [vuetify, pinia] } });
    const inForm = (field: () => unknown, props: Record<string, unknown> = {}) =>
        mount(VqForm, {
            props: { id: "f", action: "x", ...props },
            slots: { default: field as never },
            ...plugins()
        });
    const submit = async (wrapper: ReturnType<typeof inForm>) => {
        await wrapper.find("form").trigger("submit");
        await settle();
    };

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue({} as never);
    });

    afterEach(() => {
        document.body.innerHTML = "";
        vi.restoreAllMocks();
    });

    describe("VqAutocomplete", () => {
        it("updates its v-model and the form value when an item is picked", async () => {
            const picked = ref<number>();
            const wrapper = inForm(() => (
                <VqAutocomplete
                    name="color"
                    items={[{ title: "Red", value: 1 }]}
                    modelValue={picked.value}
                    {...{ "onUpdate:modelValue": (v: number) => (picked.value = v) }}
                />
            ));
            wrapper.findComponent(VAutocomplete).vm.$emit("update:modelValue", 1);
            await settle();

            expect(picked.value).toBe(1);
            await submit(wrapper);
            expect(sentData()).toEqual({ color: 1 });
        });
    });

    describe("VqCheckbox", () => {
        it("starts as false with multiple={false}, as a lone checkbox", async () => {
            const wrapper = inForm(() => <VqCheckbox name="terms" multiple={false} />);
            await submit(wrapper);
            expect(sentData()).toEqual({ terms: false });
        });
    });

    describe("VqOtpInput", () => {
        it("stores what is typed", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" length={4} />);
            wrapper.findComponent(VOtpInput).vm.$emit("update:modelValue", "4821");
            await settle();
            await submit(wrapper);
            expect(sentData()).toEqual({ otp: "4821" });
        });

        it("shows empty boxes for a null value", () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />, {
                initialValues: { otp: null }
            });
            expect(wrapper.findComponent(VOtpInput).props("modelValue")).toBe("");
        });
    });

    describe("VqTimePicker", () => {
        const touched = (wrapper: ReturnType<typeof inForm>) =>
            (wrapper.vm as unknown as { meta: { touched: boolean } }).meta.touched;

        it("stays untouched while focus moves into its open menu, and is touched once it closes", async () => {
            const wrapper = inForm(() => <VqTimePicker name="t" />);
            const menu = wrapper.findComponent(VMenu);
            const field = wrapper.findComponent(VTextField);

            menu.vm.$emit("update:modelValue", true);
            field.vm.$emit("update:focused", false);
            await flushPromises();
            expect(touched(wrapper)).toBe(false);

            menu.vm.$emit("update:modelValue", false);
            await flushPromises();
            expect(touched(wrapper)).toBe(true);
        });

        it("clears the time when the picker sends null", async () => {
            const wrapper = inForm(() => <VqTimePicker name="t" />, {
                initialValues: { t: "09:30" }
            });
            wrapper.findComponent(VMenu).vm.$emit("update:modelValue", true);
            await flushPromises();
            wrapper.findComponent(VTimePicker).vm.$emit("update:modelValue", null);
            await settle();
            await submit(wrapper);
            expect(sentData()).toStrictEqual({ t: null });
        });

        it.each([
            ['disabled=""', { disabled: "" }, true],
            ['readonly="true"', { readonly: "true" }, true],
            // The field's own attribute wins over a read-only form.
            ['readonly="false" in a read-only form', { readonly: "false" }, false]
        ])("reads %s as an HTML boolean attribute", async (name, attrs, locked) => {
            // Vue warns about a string for VTextField's boolean prop; apps do write these.
            vi.spyOn(console, "warn").mockImplementation(() => {});
            const wrapper = inForm(() => <VqTimePicker name="t" {...(attrs as object)} />, {
                readonly: name.includes("form")
            });
            await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
            expect(wrapper.find("input").attributes("aria-expanded")).toBe(
                locked ? "false" : "true"
            );
        });
    });

    describe("useVqForm", () => {
        it("goes back to its first values, dropping edits, when a reactive initialValues becomes null", async () => {
            const initial = ref<{ name: string } | null>({ name: "Ann" });
            let values: Record<string, unknown> = {};
            const wrapper = mount(
                defineComponent({
                    setup() {
                        const { wrapper: Form, values: formValues } = useVqForm({
                            initialValues: initial as never
                        });
                        return () => {
                            values = { ...formValues };
                            return h(Form, { action: "x" }, () => h(VqTextField, { name: "name" }));
                        };
                    }
                }),
                plugins()
            );
            await flushPromises();
            await wrapper.find("input").setValue("Bob");
            await settle();
            expect(values).toEqual({ name: "Bob" });

            initial.value = null;
            await settle();
            expect(values).toEqual({ name: "Ann" });
        });
    });

    describe("VqDataTable", () => {
        const headers = [{ title: "Name", key: "name" }];

        it("keeps its page when the items-per-page prop catches up with the footer's", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([{ name: "a" }], 100) as never);
            const perPage = ref(10);
            const wrapper = mount(
                () => <VqDataTable action="users" headers={headers} itemsPerPage={perPage.value} />,
                plugins()
            );
            await settle();
            const table = wrapper.findComponent(VDataTableServer);
            table.vm.$emit("update:itemsPerPage", 25);
            await settle();
            table.vm.$emit("update:page", 2);
            await settle();

            // A parent syncing its v-model:items-per-page.
            perPage.value = 25;
            await settle();
            expect(urls().at(-1)).toBe("users?page=2&itemsPerPage=25");
            expect(table.props("page")).toBe(2);
        });
    });

    describe("VqList", () => {
        const items = (n: number, from = 1) =>
            Array.from({ length: n }, (_, i) => ({ id: from + i }));

        it("pages by 10 when page-size is null", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(items(1)) as never);
            const size = ref<number | null>(null);
            mount(() => <VqList action="posts" pageSize={size.value as number} />, plugins());
            await settle();
            size.value = 5;
            await settle();
            size.value = null;
            await settle();

            expect(urls()).toEqual([
                "posts?page=1&page_size=10",
                "posts?page=1&page_size=5",
                "posts?page=1&page_size=10"
            ]);
        });

        it("waits filter-debounce before sending search", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(items(1)) as never);
            const search = ref("");
            mount(
                () => <VqList action="posts" search={search.value} filterDebounce={50} />,
                plugins()
            );
            await settle();
            search.value = "a";
            await settle(10);
            search.value = "ab";
            await settle(10);
            expect(urls()).toEqual(["posts?page=1&page_size=10"]);

            await settle(80);
            expect(urls()).toEqual([
                "posts?page=1&page_size=10",
                "posts?search=ab&page=1&page_size=10"
            ]);
        });

        it("gives the default slot the error of a later page, keeping the loaded items", async () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            vi.mocked(useAsyncAxios).mockResolvedValueOnce(page(items(2), 4) as never);
            const list = ref<VqList>();
            const wrapper = mount(
                () => (
                    <VqList
                        ref={list}
                        action="posts"
                        pageSize={2}
                        v-slots={{
                            default: ({ items, error }: { items: unknown[]; error: unknown }) => (
                                <p>
                                    {items.length} {error ? "failed" : "ok"}
                                </p>
                            )
                        }}
                    />
                ),
                plugins()
            );
            await settle();
            expect(wrapper.find("p").text()).toBe("2 ok");

            vi.mocked(useAsyncAxios).mockRejectedValueOnce(httpError(500) as never);
            await list.value!.loadMore();
            await settle();
            expect(wrapper.find("p").text()).toBe("2 failed");
        });

        it("gives its children its id in the vqList context, following a changed id", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([]) as never);
            let context: VqListContext | undefined;
            const Child = defineComponent({
                setup() {
                    context = inject<VqListContext>("vqList");
                    return () => null;
                }
            });
            const id = ref("a");
            mount(
                () => (
                    <VqList
                        id={id.value}
                        action="posts"
                        v-slots={{ "load-more": () => <Child /> }}
                    />
                ),
                plugins()
            );
            await settle();
            expect(context!.tableListId).toBe("a");
            id.value = "b";
            await settle();
            expect(context!.tableListId).toBe("b");
        });
    });

    describe("VqTableFilter and the lists it filters", () => {
        it("keeps a mounted filter's entry when its list unmounts", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page([]) as never);
            const show = ref(true);
            mount(
                () => (
                    <div>
                        <VqTableFilter id="users" initialValues={{ q: "x" }}>
                            <VqTextField name="q" />
                        </VqTableFilter>
                        {show.value && <VqDataTable id="users" action="users" headers={[]} />}
                    </div>
                ),
                plugins()
            );
            await settle();
            show.value = false;
            await settle();

            expect(useListFilterStore().filters["users_filter"]?.values).toEqual({ q: "x" });
        });

        it("keeps the rows a list took over when the list it took them from moves on", async () => {
            vi.mocked(useAsyncAxios).mockImplementation(((url: string) =>
                Promise.resolve(page([{ id: url.split("?")[0] }]))) as never);
            const firstId = ref("a");
            const secondId = ref("b");
            const rows = (cls: string) => ({
                default: ({ items }: { items: { id: string }[] }) =>
                    items.map((i) => <p class={cls}>{i.id}</p>)
            });
            const wrapper = mount(
                () => (
                    <div>
                        <VqList id={firstId.value} action="one" v-slots={rows("one")} />
                        <VqList id={secondId.value} action="two" v-slots={rows("two")} />
                    </div>
                ),
                plugins()
            );
            await settle();
            // The first list takes over "b", then the second moves on to "c".
            firstId.value = "b";
            await settle();
            secondId.value = "c";
            await settle();

            const lists = useListDataStore().lists;
            expect(lists.b_filter.items).toEqual([{ id: "one" }]);
            expect(lists.c_filter.items).toEqual([{ id: "two" }]);
            useVqListControls("b").removeItem("one");
            await flushPromises();
            expect(wrapper.findAll("p.one")).toHaveLength(0);
            expect(wrapper.findAll("p.two").map((p) => p.text())).toEqual(["two"]);
        });
    });

    describe("setup helpers", () => {
        it("VqIntegrations without a baseUrl keeps the configured one", () => {
            const before = editorConfig.baseUrl;
            createApp({}).use(VqIntegrations);
            createApp({}).use(VqIntegrations, {});
            expect(editorConfig.baseUrl).toBe(before);
        });

        it("setConfig ignores an empty baseUrl", () => {
            const before = editorConfig.baseUrl;
            setConfig({ baseUrl: "" });
            expect(editorConfig.baseUrl).toBe(before);
        });

        it("useAutoId counts up outside a component, where useId has no instance", () => {
            vi.spyOn(console, "warn").mockImplementation(() => {});
            const a = useAutoId("vq-x");
            const b = useAutoId("vq-x");
            expect(a).toMatch(/^vq-x-\d+$/);
            expect(b).not.toBe(a);
        });

        it("useVqText returns an empty string for a key it doesn't know", () => {
            let text!: ReturnType<typeof useVqText>;
            mount(
                defineComponent({
                    setup() {
                        text = useVqText();
                        return () => null;
                    }
                }),
                plugins()
            );
            expect(text("noSuchKey" as never)).toBe("");
        });

        it("the form store ignores changes for a form it doesn't hold", () => {
            const store = useFormStore();
            store.changeBusy("gone", true);
            store.changeDisabled("gone", true);
            expect(store.forms).toEqual({});
        });
    });
});
