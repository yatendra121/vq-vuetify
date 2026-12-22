import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";
import type { DefineComponent } from "vue";
import {
    VCombobox,
    VNumberInput,
    VRadio,
    VRadioGroup,
    VRangeSlider,
    VSelect,
    VSlider,
    VSwitch
} from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqCombobox,
    VqForm,
    VqNumberInput,
    VqRadioGroup,
    VqRangeSlider,
    VqSelect,
    VqSlider,
    VqSwitch
} from "../../..";

// vee-validate debounces validation by a few ms, past what flushPromises waits.
const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 30));
    await flushPromises();
};

const sent = () =>
    vi.mocked(useAsyncAxios).mock.calls.map(([, config]) => (config as { data?: unknown })?.data);

// The fields that wrap a Vuetify choice or number input with defineVqField.
describe("choice and number fields", () => {
    const plugins = () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        return { global: { plugins: [createVuetify(), pinia] }, attachTo: document.body };
    };

    beforeEach(() => {
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockResolvedValue({ message: "ok" } as never);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    const submit = async (wrapper: ReturnType<typeof mount>) => {
        await wrapper.find("form").trigger("submit");
        await settle();
    };

    // A rule that fails until the value is the one each case picks.
    // `any`: each case is a different component, which the JSX and finders can't type as one.
    const cases: [string, any, any, unknown, Record<string, unknown>][] = [
        ["VqSelect", VqSelect, VSelect, "admin", { items: ["admin", "user"] }],
        ["VqCombobox", VqCombobox, VCombobox, "typed", { items: ["a", "b"] }],
        ["VqSwitch", VqSwitch, VSwitch, true, {}],
        ["VqRadioGroup", VqRadioGroup, VRadioGroup, "b", {}],
        ["VqNumberInput", VqNumberInput, VNumberInput, 5, {}],
        ["VqSlider", VqSlider, VSlider, 40, {}],
        ["VqRangeSlider", VqRangeSlider, VRangeSlider, [10, 60], {}]
    ];

    describe.each(cases)("%s", (_name, Field, Inner, picked, attrs) => {
        const findInner = (wrapper: VueWrapper) =>
            wrapper.findComponent(Inner as DefineComponent<any>);
        const rule = (v: unknown) => JSON.stringify(v) === JSON.stringify(picked) || "Pick one";

        it("renders its Vuetify input, blocks the submit with a rule error, then submits the picked value", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x">
                        <Field name="f" rules={[rule]} {...attrs} />
                    </VqForm>
                ),
                plugins()
            );
            const inner = findInner(wrapper);
            expect(inner.exists()).toBe(true);

            await submit(wrapper);
            expect(useAsyncAxios).not.toHaveBeenCalled();
            expect(inner.props("errorMessages")).toEqual(["Pick one"]);

            inner.vm.$emit("update:modelValue", picked);
            await settle();
            // A field showing an error validates again on change, so the error clears.
            expect(inner.props("errorMessages")).toEqual([]);
            expect(inner.props("modelValue")).toEqual(picked);

            await submit(wrapper);
            expect(sent()).toEqual([{ f: picked }]);
        });

        it('validates when it loses focus, with validate-on="blur"', async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x" validateOn="blur">
                        {Field === VqRadioGroup ? (
                            <Field name="f" rules={[rule]} {...attrs}>
                                <VRadio label="A" value="a" />
                            </Field>
                        ) : (
                            <Field name="f" rules={[rule]} {...attrs} />
                        )}
                    </VqForm>
                ),
                plugins()
            );
            // Focus moves in the DOM, so a radio group sees focusin and focusout. A slider
            // takes focus on its thumb.
            const thumb = wrapper.find(".v-slider-thumb");
            const target = (thumb.exists() ? thumb : wrapper.find("input")).element as HTMLElement;
            target.focus();
            await settle();
            target.blur();
            await settle();
            expect(findInner(wrapper).props("errorMessages")).toEqual(["Pick one"]);
        });

        it("follows the form's value", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x" initialValues={{ f: picked }}>
                        <Field name="f" {...attrs} />
                    </VqForm>
                ),
                plugins()
            );
            await flushPromises();
            expect(findInner(wrapper).props("modelValue")).toEqual(picked);
        });
    });

    describe("VqSwitch default", () => {
        it("submits false when left off, and the false-value if set", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x">
                        <VqSwitch name="active" />
                        <VqSwitch name="mode" trueValue="on" false-value="off" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{ active: false, mode: "off" }]);
        });

        it("leaves a switch group (value or multiple) to the app", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x">
                        <VqSwitch name="days" value="mon" />
                        <VqSwitch name="tags" multiple />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{}]);
        });

        it("toggles on a click", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x">
                        <VqSwitch name="active" />
                    </VqForm>
                ),
                plugins()
            );
            await wrapper.find("input").setValue(true);
            await submit(wrapper);
            expect(sent()).toEqual([{ active: true }]);
        });
    });

    it("VqRadioGroup takes the value of the v-radio clicked", async () => {
        const wrapper = mount(
            () => (
                <VqForm action="x">
                    <VqRadioGroup name="size">
                        <VRadio label="S" value="s" />
                        <VRadio label="M" value="m" />
                    </VqRadioGroup>
                </VqForm>
            ),
            plugins()
        );
        await wrapper.findAll("input[type='radio']")[1]!.setValue(true);
        await submit(wrapper);
        expect(sent()).toEqual([{ size: "m" }]);
    });

    it("VqNumberInput stores a number from typing", async () => {
        const wrapper = mount(
            () => (
                <VqForm action="x">
                    <VqNumberInput name="qty" />
                </VqForm>
            ),
            plugins()
        );
        await wrapper.find("input").setValue("12");
        await submit(wrapper);
        expect(sent()).toEqual([{ qty: 12 }]);
    });

    it("VqSlider's thumb is named by its label, for screen readers, unless the app names it", () => {
        const thumbName = (slider: any, defaults = {}) =>
            mount(() => <VqForm action="x">{slider}</VqForm>, {
                global: { plugins: [createVuetify({ defaults }), createPinia()] }
            })
                .find("[role=slider]")
                .attributes("aria-label");

        expect(thumbName(<VqSlider name="v" label="Volume" />)).toBe("Volume");
        expect(thumbName(<VqSlider name="v" label="Volume" aria-label="Sound" />)).toBe("Sound");
        expect(thumbName(<VqSlider name="v" />, { VqSlider: { label: "Level" } })).toBe("Level");
        expect(thumbName(<VqSlider name="v" />)).toBeUndefined();
    });

    describe("slider defaults", () => {
        it("start where Vuetify shows them: VqSlider at min, VqRangeSlider at [min, max]", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x">
                        <VqSlider name="plain" />
                        <VqSlider name="volume" min="10" />
                        <VqRangeSlider name="all" />
                        <VqRangeSlider name="price" min={5} max="50" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{ plain: 0, volume: 10, all: [0, 100], price: [5, 50] }]);
        });

        it("fall back to 0 and 100 when min or max isn't a number", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x">
                        <VqRangeSlider name="r" min="low" max="high" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{ r: [0, 100] }]);
        });

        it("keep an initial value", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="x" initialValues={{ volume: 70, price: [20, 30] }}>
                        <VqSlider name="volume" />
                        <VqRangeSlider name="price" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{ volume: 70, price: [20, 30] }]);
        });
    });
});
