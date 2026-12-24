import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRulesPlugin, createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, ref } from "vue";
import { useForm } from "vee-validate";
import { VForm, VTextField } from "vuetify/components";
import { object, string } from "yup";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    VqCheckbox,
    VqColorPicker,
    VqCombobox,
    VqDatePicker,
    VqForm,
    VqTextField,
    type VqFormExposed
} from "../../..";
import { typeKeys } from "../../../__tests__/typeKeys";

// vee-validate debounces validation by a few ms, past what flushPromises waits.
const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 30));
    await flushPromises();
};

const required = (v: unknown) => !!v || "Name is required";
const sent = () =>
    vi.mocked(useAsyncAxios).mock.calls.map(([, config]) => (config as { data?: unknown })?.data);

// How a Vq* field binds to its VqForm: rules, validate-on, touched, v-model,
// error-messages and default values.
describe("field binding", () => {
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

    const type = async (wrapper: ReturnType<typeof mount>, value: string) => {
        await wrapper.find("input").setValue(value);
        await settle();
    };
    const blur = async (wrapper: ReturnType<typeof mount>) => {
        await wrapper.find("input").trigger("focus");
        await wrapper.find("input").trigger("blur");
        await settle();
    };
    const submit = async (wrapper: ReturnType<typeof mount>) => {
        await wrapper.find("form").trigger("submit");
        await settle();
    };

    describe("rules", () => {
        it("block the submit and show their message", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="users">
                        <VqTextField name="name" rules={[required]} />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);

            expect(useAsyncAxios).not.toHaveBeenCalled();
            expect(wrapper.text()).toContain("Name is required");

            await type(wrapper, "Ann");
            expect(wrapper.text()).not.toContain("Name is required");
            await submit(wrapper);
            expect(sent()).toEqual([{ name: "Ann" }]);
        });

        it("take a fixed result, as Vuetify does", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="users">
                        <VqTextField name="name" rules={["Always wrong"]} />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(wrapper.text()).toContain("Always wrong");
            expect(useAsyncAxios).not.toHaveBeenCalled();
        });

        it("are found by name with Vuetify's rules plugin, as its inputs do", async () => {
            const vuetify = createVuetify();
            const even = () => (v: unknown) => Number(v) % 2 === 0 || "Not even";
            const aliases = { even };
            const wrapper = mount(
                () => (
                    <VqForm action="users">
                        <VqTextField
                            name="name"
                            validateOn="input"
                            rules={["required", ["minLength", 3, "Too short"], "$even"]}
                        />
                    </VqForm>
                ),
                {
                    global: {
                        plugins: [
                            vuetify,
                            createPinia(),
                            createRulesPlugin({ aliases }, vuetify.locale)
                        ]
                    }
                }
            );
            const message = () => wrapper.find(".v-messages").text();
            await submit(wrapper);
            // Vuetify's own message, in its locale.
            expect(message()).toBe("This field is required");
            await type(wrapper, "12");
            expect(message()).toBe("Too short");
            await type(wrapper, "123");
            expect(message()).toBe("Not even");
            await type(wrapper, "124");
            expect(wrapper.find("input").attributes("aria-invalid")).toBeUndefined();
            await submit(wrapper);
            expect(sent()).toEqual([{ name: "124" }]);
        });

        it("are ignored, with a warning, when the form has a validation-schema", async () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const wrapper = mount(
                () => (
                    <VqForm action="users" validationSchema={object({ name: string() })}>
                        <VqTextField name="name" rules={[required]} />
                    </VqForm>
                ),
                plugins()
            );
            expect(warn.mock.calls.flat().join(" ")).toContain("validation-schema");
            await submit(wrapper);
            expect(useAsyncAxios).toHaveBeenCalledTimes(1);
            warn.mockRestore();
        });
    });

    it("is named by its label in the messages of the form's schema, else by its name", async () => {
        // A vee-validate rule, which gets the field's name for its message.
        const filled = (v: unknown, { field }: { field: string }) => !!v || `${field} is required`;
        const label = ref("Email");
        const wrapper = mount(
            () => (
                <VqForm
                    action="users"
                    validationSchema={{ email: filled, terms: filled, city: filled }}
                >
                    <VqTextField name="email" label={label.value} />
                    <VqCheckbox name="terms" label="Terms" />
                    <VqTextField name="city" />
                </VqForm>
            ),
            plugins()
        );
        const messages = () => wrapper.findAll(".v-messages").map((message) => message.text());
        await submit(wrapper);
        expect(messages()).toEqual(["Email is required", "Terms is required", "city is required"]);

        label.value = "E-mail";
        await submit(wrapper);
        expect(messages()[0]).toBe("E-mail is required");
    });

    describe("validate-on", () => {
        const mountName = (form: Record<string, unknown>, field: Record<string, unknown> = {}) =>
            mount(
                () => (
                    <VqForm action="users" {...form}>
                        <VqTextField
                            name="name"
                            rules={[(v: string) => !v || v.length > 2 || "Too short"]}
                            {...field}
                        />
                    </VqForm>
                ),
                plugins()
            );

        it("is submit by default: typing and blur show no error until a submit", async () => {
            const wrapper = mountName({});
            await type(wrapper, "a");
            await blur(wrapper);
            expect(wrapper.text()).not.toContain("Too short");

            await submit(wrapper);
            expect(wrapper.text()).toContain("Too short");
        });

        it("re-validates on input once an error shows", async () => {
            const wrapper = mountName({});
            await type(wrapper, "a");
            await submit(wrapper);
            await type(wrapper, "abc");
            expect(wrapper.text()).not.toContain("Too short");
        });

        it("input on the field validates as you type", async () => {
            const wrapper = mountName({}, { validateOn: "input" });
            await type(wrapper, "a");
            expect(wrapper.text()).toContain("Too short");
        });

        it("blur on the field validates when it loses focus", async () => {
            const wrapper = mountName({}, { validateOn: "blur" });
            await type(wrapper, "a");
            expect(wrapper.text()).not.toContain("Too short");
            await blur(wrapper);
            expect(wrapper.text()).toContain("Too short");
        });

        // Vuetify's inputs report the lost focus first, and store these as they handle it.
        it.each([
            [
                "a typed date",
                "01152024",
                "2024-01-15",
                () => <VqDatePicker name="f" rules={[required]} />
            ],
            [
                "the last entry of a multiple combobox",
                "vue",
                ["vue"],
                () => (
                    <VqCombobox
                        name="f"
                        multiple
                        rules={[(v) => !!v?.length || "Name is required"]}
                    />
                )
            ]
        ])("blur validates %s", async (_what, keys, stored, field) => {
            const form = ref<VqFormExposed>();
            const wrapper = mount(
                () => (
                    <VqForm ref={form} action="users" validateOn="blur">
                        {field()}
                    </VqForm>
                ),
                plugins()
            );
            const input = wrapper.find("input").element;
            input.focus();
            await typeKeys(input, keys);
            input.blur();
            await settle();
            expect(form.value!.values).toEqual({ f: stored });
            expect(wrapper.text()).not.toContain("Name is required");
        });

        it("on the form applies to every field, and the field's own wins", async () => {
            const formLevel = mountName({ validateOn: "input" });
            await type(formLevel, "a");
            expect(formLevel.text()).toContain("Too short");

            const fieldWins = mountName({ validateOn: "input" }, { validateOn: "submit" });
            await type(fieldWins, "a");
            expect(fieldWins.text()).not.toContain("Too short");
        });
    });

    it("blur marks the field touched", async () => {
        const form = ref<VqFormExposed>();
        const wrapper = mount(
            () => (
                <VqForm ref={form} action="users">
                    <VqTextField name="name" />
                </VqForm>
            ),
            plugins()
        );
        expect(form.value!.meta.touched).toBe(false);
        await blur(wrapper);
        expect(form.value!.meta.touched).toBe(true);
    });

    it("a color picker marks the field touched on blur too", async () => {
        const form = ref<VqFormExposed>();
        const wrapper = mount(
            () => (
                <VqForm ref={form} action="users">
                    <VqColorPicker name="color" />
                </VqForm>
            ),
            plugins()
        );
        await blur(wrapper);
        expect(form.value!.meta.touched).toBe(true);
    });

    describe("v-model", () => {
        it("follows the form value both ways", async () => {
            const name = ref("Ann");
            const form = ref<VqFormExposed>();
            const wrapper = mount(
                () => (
                    <VqForm ref={form} action="users">
                        <VqTextField name="name" v-model={name.value} />
                    </VqForm>
                ),
                plugins()
            );
            await settle();
            expect(form.value!.values).toEqual({ name: "Ann" });
            expect((wrapper.find("input").element as HTMLInputElement).value).toBe("Ann");

            await type(wrapper, "Bob");
            expect(name.value).toBe("Bob");

            form.value!.setFieldValue("name", "Cat");
            await settle();
            expect(name.value).toBe("Cat");
            expect((wrapper.find("input").element as HTMLInputElement).value).toBe("Cat");

            name.value = "Dan";
            await settle();
            expect(form.value!.values).toEqual({ name: "Dan" });
        });
    });

    it("shows error-messages from the app after the validation error", async () => {
        const wrapper = mount(
            () => (
                <VqForm action="users">
                    <VqTextField name="name" rules={[required]} error-messages="Taken" />
                </VqForm>
            ),
            plugins()
        );
        await settle();
        expect(wrapper.text()).toContain("Taken");

        await submit(wrapper);
        // Vuetify shows `max-errors` (1) of them.
        expect(wrapper.findComponent(VTextField).props("errorMessages")).toEqual([
            "Name is required",
            "Taken"
        ]);
        expect(wrapper.find(".v-messages").text()).toBe("Name is required");
    });

    it("reset clears the values without showing errors", async () => {
        const form = ref<VqFormExposed>();
        const wrapper = mount(
            () => (
                <VqForm ref={form} action="users">
                    <VqTextField name="name" rules={[required]} />
                </VqForm>
            ),
            plugins()
        );
        await type(wrapper, "Ann");
        await submit(wrapper);
        await wrapper.find("form").trigger("reset");
        await settle();

        expect(form.value!.values.name).toBeFalsy();
        expect(wrapper.text()).not.toContain("Name is required");
    });

    // VForm empties its inputs on reset, which must not validate them as empty.
    it("a reset button shows no error next to the starting value", async () => {
        const changes: unknown[] = [];
        const wrapper = mount(
            () => (
                <VqForm action="users" validateOn="input" initialValues={{ name: "Ann" }}>
                    <VqTextField
                        name="name"
                        rules={[required]}
                        onUpdate:modelValue={(value: unknown) => changes.push(value)}
                    />
                </VqForm>
            ),
            plugins()
        );
        for (const typed of ["Bob", ""]) {
            await type(wrapper, typed);
            await wrapper.find("form").trigger("reset");
            await settle();
            expect(wrapper.find("input").element.value).toBe("Ann");
            expect(wrapper.find("input").attributes("aria-invalid")).toBeUndefined();
        }
        expect(changes).toEqual(["Bob", "Ann", "", "Ann"]);
        // And the field takes changes again.
        await type(wrapper, "");
        expect(wrapper.find(".v-messages").text()).toBe("Name is required");
    });

    it("keeps taking changes after a reset the app cancels", async () => {
        const cancel = { onResetCapture: (e: Event) => e.stopImmediatePropagation() };
        const wrapper = mount(
            () => (
                <VqForm action="users" {...cancel}>
                    <VqTextField name="name" />
                </VqForm>
            ),
            plugins()
        );
        await type(wrapper, "Ann");
        await wrapper.find("form").trigger("reset");
        await type(wrapper, "Bob");
        await submit(wrapper);
        expect(sent()).toEqual([{ name: "Bob" }]);
    });

    it("works in a vee-validate form of the app's own, without a VqForm", async () => {
        const onValid = vi.fn();
        const Form = defineComponent(() => {
            const { handleSubmit } = useForm({ initialValues: { name: "Asha" } });
            const onSubmit = handleSubmit((values) => onValid(values));
            return () => (
                <VForm onSubmit={onSubmit}>
                    <VqTextField name="name" rules={[required]} />
                    <VqCheckbox name="agree" />
                </VForm>
            );
        });
        const wrapper = mount(Form, plugins());
        await submit(wrapper);
        expect(onValid.mock.calls).toEqual([[{ name: "Asha", agree: false }]]);

        await type(wrapper, "");
        await submit(wrapper);
        expect(onValid).toHaveBeenCalledTimes(1);
        expect(wrapper.text()).toContain("Name is required");
    });

    describe("VqCheckbox default", () => {
        it("submits false when left unchecked, and the false-value if set", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="users">
                        <VqCheckbox name="agree" />
                        <VqCheckbox name="plan" trueValue="pro" falseValue="free" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{ agree: false, plan: "free" }]);
        });

        it("leaves a checkbox group (value or multiple) to the app", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="users">
                        <VqCheckbox name="roles" value="admin" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{}]);
        });

        it("keeps an initial value", async () => {
            const wrapper = mount(
                () => (
                    <VqForm action="users" initialValues={{ agree: true }}>
                        <VqCheckbox name="agree" />
                    </VqForm>
                ),
                plugins()
            );
            await submit(wrapper);
            expect(sent()).toEqual([{ agree: true }]);
        });

        it("starts unchecked at a new name too", async () => {
            const name = ref("agree");
            const wrapper = mount(
                () => (
                    <VqForm action="users">
                        <VqCheckbox name={name.value} />
                    </VqForm>
                ),
                plugins()
            );
            await flushPromises();

            name.value = "consent";
            await flushPromises();
            await submit(wrapper);

            expect(sent()).toEqual([{ agree: false, consent: false }]);
        });
    });
});
