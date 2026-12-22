import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia } from "pinia";
import * as vuetify from "vuetify/components";
import { h, nextTick, ref, shallowRef, type Component } from "vue";
import { number, object, string } from "yup";
import * as lib from "../../..";
import { VqForm, VqNumberInput, VqSelect, VqTextField } from "../../..";

// Each field, the Vuetify input it renders, and a value for it.
const fields: [string, string, unknown][] = [
    ["VqTextField", "VTextField", "a"],
    ["VqTextarea", "VTextarea", "a"],
    ["VqSelect", "VSelect", "a"],
    ["VqCombobox", "VCombobox", "a"],
    ["VqAutocomplete", "VAutocomplete", "a"],
    ["VqCheckbox", "VCheckbox", true],
    ["VqSwitch", "VSwitch", true],
    ["VqRadioGroup", "VRadioGroup", "a"],
    ["VqNumberInput", "VNumberInput", 5],
    ["VqSlider", "VSlider", 5],
    ["VqRangeSlider", "VRangeSlider", [5, 10]],
    ["VqDatePicker", "VDateInput", "2024-01-15"],
    ["VqTimePicker", "VTimeInput", "09:30"],
    ["VqColorPicker", "VColorInput", "#FF0000"],
    ["VqOtpInput", "VOtpInput", "123456"],
    ["VqFileInput", "VFileInput", new File(["a"], "a.txt")],
    ["VqFileUpload", "VFileUpload", new File(["a"], "a.txt")]
];
const component = (name: string) => ({ ...vuetify, ...lib })[name as "VqTextField"] as Component;

const settle = async () => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 30));
    await flushPromises();
};

// A template ref to a field has what one to its Vuetify input has.
describe("template refs", () => {
    let unmount: (() => void) | undefined;
    const show = async (render: () => unknown) => {
        const wrapper = mount(() => <vuetify.VApp>{render()}</vuetify.VApp>, {
            global: { plugins: [createVuetify(), createPinia()] },
            attachTo: document.body
        });
        unmount = () => wrapper.unmount();
        await settle();
        return wrapper;
    };
    afterEach(() => unmount?.());

    it.each(fields)("%s has everything a ref to %s has", async (name, input) => {
        const field = shallowRef<any>();
        const native = shallowRef<any>();
        await show(() => [
            h(component(name), { ref: field, name: "a" }),
            h(component(input), { ref: native })
        ]);

        const keys = [
            ...["focus", "blur", "select", "isFocused", "isValid", "errorMessages"],
            ...["menu", "search", "filteredItems", "controlRef", "value"]
        ];
        const has = (target: object) => keys.filter((key) => key in target);
        expect(has(native.value).length).toBeGreaterThan(0);
        expect(has(field.value)).toEqual(has(native.value));

        // The same kind of element takes the focus, if any does.
        const focused = (target: any) => {
            (document.activeElement as HTMLElement).blur();
            target.focus?.();
            return document.activeElement!.outerHTML.replace(/ (id|name|aria-\w+)="[^"]*"/g, "");
        };
        expect(focused(field.value)).toBe(focused(native.value));
    });

    it.each(fields)("%s validates and resets in the form", async (name, _input, start) => {
        const field = shallowRef<any>();
        const form = shallowRef<any>();
        const rule = vi.fn((value: unknown) => value === "nothing" || "Not this");
        await show(() => (
            <VqForm ref={form} action="users" initialValues={{ a: start }}>
                {h(component(name), { ref: field, name: "a", rules: [rule] })}
            </VqForm>
        ));
        const errors = () => form.value.errors.a;

        expect(await field.value.validate(true)).toEqual(["Not this"]);
        expect(errors()).toBeUndefined();
        expect(await field.value.validate()).toEqual(["Not this"]);
        await nextTick();
        expect(errors()).toBe("Not this");
        expect(field.value.isValid ?? false).toBe(false);

        await field.value.resetValidation();
        await settle();
        expect(errors()).toBeUndefined();
        expect(form.value.values.a).toEqual(start);

        form.value.setFieldValue("a", undefined);
        await field.value.validate();
        await field.value.reset();
        await settle();
        expect(form.value.values.a).toEqual(start);
        expect(errors()).toBeUndefined();
    });

    it("validate with the form's schema, that field only", async () => {
        const age = ref<VqNumberInput>();
        const wrapper = await show(() => (
            <VqForm
                action="users"
                validationSchema={object({
                    name: string().required("Name is required"),
                    age: number().required("Age is required")
                })}
            >
                <VqTextField name="name" />
                <VqNumberInput ref={age} name="age" />
            </VqForm>
        ));
        expect(await age.value!.validate()).toEqual(["Age is required"]);
        await settle();
        expect(wrapper.text()).toContain("Age is required");
        expect(wrapper.text()).not.toContain("Name is required");
    });

    it("keep the field's own props, and follow and set the input's state", async () => {
        const role = ref<VqSelect>();
        const wrapper = await show(() => [
            <VqSelect ref={role} name="role" items={["admin"]} />,
            <output>{String(role.value?.menu)}</output>
        ]);
        expect(role.value!.name).toBe("role");
        expect(role.value!.$props.name).toBe("role");
        expect(role.value!.$el).toBe(wrapper.find(".v-select").element);
        expect("nope" in role.value!).toBe(false);

        role.value!.menu = true;
        await settle();
        expect(document.querySelector(".v-list")?.textContent).toContain("admin");
        expect(wrapper.find("output").text()).toBe("true");
    });
});
