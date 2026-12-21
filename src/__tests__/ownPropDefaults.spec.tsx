import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { createVuetify } from "vuetify";
import { VDateInput, VDialog, VForm, VInput, VMenu } from "vuetify/components";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));
vi.mock("@tinymce/tinymce-vue", () => ({
    default: defineComponent({
        name: "TinyEditorStub",
        props: ["init", "tinymceScriptSrc"],
        render: () => h("textarea")
    })
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    useVqForm,
    VqCheckbox,
    VqDataTable,
    VqDataTableItemAction,
    VqDatePicker,
    VqForm,
    VqList,
    VqOtpInput,
    VqSlider,
    VqSubmitBtn,
    VqTextField,
    VqTimePicker
} from "..";
import { VqTextEditor } from "../integrations";

const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 30));
    await flushPromises();
};
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => String(url));
const headers = [{ title: "Name", key: "name" }];
const required = [(v: unknown) => !!v || "Required"];

// A component's own props can be set app-wide in createVuetify({ defaults }), as the props
// of Vuetify's components can.
describe("defaults for the components' own props", () => {
    const render = (defaults: Record<string, Record<string, unknown>>, ui: () => unknown) => {
        const pinia = createPinia();
        setActivePinia(pinia);
        return mount(ui as () => ReturnType<typeof h>, {
            global: { plugins: [createVuetify({ defaults }), pinia] },
            attachTo: document.body
        });
    };

    beforeEach(() => {
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue({
            data: [{ id: 1, name: "Ann" }],
            total: 50
        } as never);
    });
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("sets VqDataTable's page size and serial numbers", async () => {
        const wrapper = render({ VqDataTable: { itemsPerPage: 25, serialNo: true } }, () => (
            <VqDataTable action="users" headers={headers} />
        ));
        await settle();
        expect(urls()).toEqual(["users?page=1&itemsPerPage=25"]);
        expect(wrapper.findAll("th").map((th) => th.text())).toEqual(["#", "Name"]);
    });

    it("lets a prop win, false included, and follows it when it changes", async () => {
        const size = ref<number | undefined>(5);
        const wrapper = render({ VqDataTable: { itemsPerPage: 25, serialNo: true } }, () => (
            <VqDataTable
                action="users"
                headers={headers}
                itemsPerPage={size.value}
                serialNo={false}
            />
        ));
        await settle();
        expect(wrapper.findAll("th")).toHaveLength(1);
        size.value = undefined;
        await settle();
        expect(urls()).toEqual(["users?page=1&itemsPerPage=5", "users?page=1&itemsPerPage=25"]);
    });

    it("sets VqList's page size and load-more button", async () => {
        const wrapper = render({ VqList: { pageSize: 25, loadMoreBtn: false } }, () => (
            <VqList action="users" itemTitle="name" />
        ));
        await settle();
        expect(urls()).toEqual(["users?page=1&page_size=25"]);
        expect(wrapper.find("button").exists()).toBe(false);
    });

    it("sets validate-on for every form, and passes VForm's props on", async () => {
        const wrapper = render({ VqForm: { validateOn: "input", class: "app-form" } }, () => (
            <VqForm action="users" class="own">
                <VqTextField name="name" rules={required} />
            </VqForm>
        ));
        expect(wrapper.findComponent(VForm).classes()).toEqual(
            expect.arrayContaining(["app-form", "own"])
        );
        await wrapper.find("input").setValue("a");
        await wrapper.find("input").setValue("");
        await settle();
        expect(wrapper.text()).toContain("Required");
    });

    it("applies VqForm's defaults to the form of useVqForm", async () => {
        const Page = defineComponent(() => {
            const { wrapper: Form } = useVqForm();
            return () => (
                <Form action="users">
                    <VqTextField name="name" rules={required} />
                </Form>
            );
        });
        const wrapper = render({ VqForm: { validateOn: "input" } }, () => <Page />);
        await wrapper.find("input").setValue("a");
        await wrapper.find("input").setValue("");
        await settle();
        expect(wrapper.text()).toContain("Required");
    });

    it("sets validate-on for one kind of field", async () => {
        const wrapper = render({ VqTextField: { validateOn: "input" } }, () => (
            <VqTextField name="name" rules={required} />
        ));
        await wrapper.find("input").setValue("a");
        await wrapper.find("input").setValue("");
        await settle();
        expect(wrapper.text()).toContain("Required");
    });

    it("sets VqDatePicker's date-only", async () => {
        let values: Record<string, unknown> = {};
        const wrapper = render({ VqDatePicker: { dateOnly: false } }, () => (
            <VqForm
                action="users"
                v-slots={{
                    default: (slot: { values: Record<string, unknown> }) => {
                        values = slot.values;
                        return <VqDatePicker name="day" />;
                    }
                }}
            />
        ));
        wrapper.findComponent(VDateInput).vm.$emit("update:modelValue", new Date(2024, 0, 5));
        await settle();
        expect(values.day).toBeInstanceOf(Date);
    });

    it("starts a slider and a checkbox at the value their defaults show", async () => {
        let values: Record<string, unknown> = {};
        render({ VqSlider: { min: 10 }, VqCheckbox: { falseValue: "no" } }, () => (
            <VqForm
                action="users"
                v-slots={{
                    default: (slot: { values: Record<string, unknown> }) => {
                        values = slot.values;
                        return [
                            <VqSlider name="low" />,
                            <VqSlider name="own" min={20} />,
                            <VqCheckbox name="news" />,
                            <VqCheckbox name="kebab" {...{ "false-value": "off" }} />
                        ];
                    }
                }}
            />
        ));
        await settle();
        expect(values).toEqual({ low: 10, own: 20, news: "no", kebab: "off" });
    });

    it("sets VqDataTableItemAction's tooltip and dialog props", () => {
        const wrapper = render(
            { VqDataTableItemAction: { tooltip: "Remove", dialogProps: { maxWidth: 650 } } },
            () => <VqDataTableItemAction action="users" itemId={1} />
        );
        expect(wrapper.find("button").attributes("aria-label")).toBe("Remove");
        expect(wrapper.findComponent(VDialog).props("maxWidth")).toBe(650);
    });

    it("sets VqSubmitBtn's text", () => {
        const wrapper = render({ VqSubmitBtn: { text: "Save" } }, () => <VqSubmitBtn />);
        expect(wrapper.text()).toBe("Save");
    });

    it("keeps VqTimePicker's menu closed for a disabled default, unless the field says so", () => {
        const wrapper = render({ VqTimePicker: { disabled: true } }, () => [
            <VqTimePicker name="a" />,
            <VqTimePicker name="b" disabled={false} />
        ]);
        const menus = wrapper.findAllComponents(VMenu);
        expect(menus.map((menu) => menu.props("disabled"))).toEqual([true, false]);
    });

    it("gives hide-details to the VInput around VqOtpInput", () => {
        const wrapper = render({ VqOtpInput: { hideDetails: true, class: "app-otp" } }, () => (
            <VqOtpInput name="code" class="own" />
        ));
        expect(wrapper.findComponent(VInput).props("hideDetails")).toBe(true);
        expect(wrapper.find(".v-otp-input").classes()).toEqual(
            expect.arrayContaining(["app-otp", "own"])
        );
    });

    it("sets VqTextEditor's props, and its VInput's", () => {
        const wrapper = render(
            { VqTextEditor: { height: 500, hideDetails: true, baseUrl: "/cdn" } },
            () => [
                <VqTextEditor name="body" />,
                <VqTextEditor name="note" height={100} {...{ "hide-details": false }} />
            ]
        );
        const editors = wrapper.findAllComponents({ name: "TinyEditorStub" });
        expect(editors.map((editor) => editor.props("init").height)).toEqual([500, 100]);
        expect(editors[0]!.props("tinymceScriptSrc")).toMatch(/^\/cdn\//);
        expect(
            wrapper.findAllComponents(VInput).map((input) => input.props("hideDetails"))
        ).toEqual([true, false]);
    });
});
