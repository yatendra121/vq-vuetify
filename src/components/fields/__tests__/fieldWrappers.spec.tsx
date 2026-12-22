import { mount } from "@vue/test-utils";
import { h, type Component } from "vue";
import { describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import {
    VAutocomplete,
    VCheckbox,
    VColorInput,
    VCombobox,
    VDateInput,
    VFileInput,
    VFileUpload,
    VNumberInput,
    VOtpInput,
    VRadioGroup,
    VRangeSlider,
    VSelect,
    VSlider,
    VSwitch,
    VTextarea,
    VTextField,
    VTimeInput
} from "vuetify/components";
import * as lib from "../../..";

type Field = [name: string, input: Component];

const textFields: Field[] = [
    ["VqTextField", VTextField],
    ["VqTextarea", VTextarea],
    ["VqSelect", VSelect],
    ["VqCombobox", VCombobox],
    ["VqAutocomplete", VAutocomplete],
    ["VqNumberInput", VNumberInput],
    ["VqDatePicker", VDateInput],
    ["VqTimePicker", VTimeInput],
    ["VqColorPicker", VColorInput],
    ["VqFileInput", VFileInput]
];
const fields: Field[] = [
    ...textFields,
    ["VqCheckbox", VCheckbox],
    ["VqSwitch", VSwitch],
    ["VqRadioGroup", VRadioGroup],
    ["VqSlider", VSlider],
    ["VqRangeSlider", VRangeSlider],
    ["VqOtpInput", VOtpInput],
    ["VqFileUpload", VFileUpload]
];

// Each field is its Vuetify input: what an app gives the one, the other gets.
describe("every field", () => {
    const mountField = (
        name: string,
        props: Record<string, unknown> = {},
        { slots = {}, defaults = {} } = {}
    ) =>
        mount(() => h((lib as Record<string, any>)[name], { name: "field", ...props }, slots), {
            global: { plugins: [createVuetify({ defaults })] }
        });

    it.each(fields)("%s renders its input alone, without a form", (name, input) => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        expect(mountField(name).findComponent(input).exists()).toBe(true);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it.each(fields)("%s passes props, its app defaults and attributes on", (name, input) => {
        const wrapper = mountField(
            name,
            { density: "compact", theme: "dark", class: "mine", "data-test": "x" },
            { defaults: { [name]: { density: "comfortable", color: "secondary" } } }
        );
        const { density, theme, color } = wrapper.findComponent(input).props() as any;
        expect({ density, theme, color }).toEqual({
            density: "compact",
            theme: "dark",
            color: "secondary"
        });
        expect(wrapper.find(".mine").exists()).toBe(true);
        expect(wrapper.findAll("[data-test=x]")).toHaveLength(1);
    });

    describe.each(textFields)("%s", (name) => {
        it("has the variant it is given, else the app's", () => {
            const defaults = { VTextField: { variant: "solo" }, [name]: { variant: "outlined" } };
            const field = (props = {}) => mountField(name, props, { defaults }).find(".v-field");
            expect(field().classes()).toContain("v-field--variant-outlined");
            expect(field({ variant: "underlined" }).classes()).toContain(
                "v-field--variant-underlined"
            );
        });

        it("renders the slots of its input", () => {
            const wrapper = mountField(name, {}, { slots: { append: () => <i class="own" /> } });
            expect(wrapper.find(".v-input__append .own").exists()).toBe(true);
        });

        it("reports clicks on its icons", async () => {
            const onClick = vi.fn();
            const wrapper = mountField(name, { appendIcon: "mdi-a", "onClick:append": onClick });
            await wrapper.find(".v-input__append .v-icon").trigger("click");
            expect(onClick).toHaveBeenCalledTimes(1);
        });
    });
});
