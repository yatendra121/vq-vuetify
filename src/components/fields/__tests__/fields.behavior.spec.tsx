import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { h, ref, type Component } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { VuetifyDateAdapter } from "vuetify/date/adapters/vuetify";
import {
    VAutocomplete,
    VColorInput,
    VDateInput,
    VDatePicker,
    VFileInput,
    VFileUpload,
    VMenu,
    VOtpInput,
    VTextField,
    VTimePicker
} from "vuetify/components";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { mixed, object, string } from "yup";

// Only the request is mocked; the real readErrorResponse reads the failures.
vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqForm } from "../../form/VqForm";
import { VqDatePicker } from "../VqDatePicker";
import { VqOtpInput } from "../VqOtpInput";
import { VqFileInput } from "../VqFileInput";
import { VqFileUpload } from "../VqFileUpload";
import { VqAutocomplete } from "../VqAutocomplete";
import { VqColorPicker } from "../VqColorPicker";
import { VqTimePicker } from "../VqTimePicker";
import { VqSubmitBtn } from "../../form/VqSubmitBtn";
import type { VqFormExposed } from "../../../composables/useFormSubmit";
import { httpError } from "../../../__tests__/httpError";
import { typeKeys } from "../../../__tests__/typeKeys";

// vee-validate debounces schema validation by 5ms, past what flushPromises waits.
// A 422 rejection from axios, which the real readErrorResponse reads.
const validationError = (data: object) =>
    httpError(422, { errorCode: "validation_failed", ...data });

const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 20));
    await flushPromises();
};

describe("field wrappers behaviour", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    const inForm = (field: () => any, props: Record<string, unknown> = {}) =>
        mount(VqForm, {
            props: { id: "f", action: "x", ...props },
            slots: { default: field },
            global: { plugins: [vuetify, pinia] }
        });

    describe("VqDatePicker", () => {
        const originalTz = process.env.TZ;
        afterEach(() => {
            // Assigning undefined would set the literal string "undefined".
            if (originalTz === undefined) delete process.env.TZ;
            else process.env.TZ = originalTz;
        });

        const shown = (wrapper: VueWrapper<any>) =>
            wrapper.findComponent(VDateInput).props("modelValue") as Date | Date[] | null;
        const day = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

        it("renders a VDateInput", () => {
            const wrapper = inForm(() => <VqDatePicker name="d" />);
            expect(wrapper.findComponent(VDateInput).exists()).toBe(true);
        });

        it("shows a date-only value on its own calendar day west of Greenwich", () => {
            process.env.TZ = "America/New_York";
            const wrapper = inForm(() => <VqDatePicker name="d" />, {
                initialValues: { d: "2024-01-15" }
            });
            expect(day(shown(wrapper) as Date)).toEqual([2024, 1, 15]);
        });

        it.each([
            "2024-01-15T00:00:00.000000Z",
            "2024-01-15T00:00:00Z",
            "2024-01-15T00:00:00+00:00"
        ])("shows %s (a date at UTC midnight) on its own day west of Greenwich", (value) => {
            process.env.TZ = "America/New_York";
            const wrapper = inForm(() => <VqDatePicker name="d" />, {
                initialValues: { d: value }
            });
            expect(day(shown(wrapper) as Date)).toEqual([2024, 1, 15]);
        });

        it("keeps the local time of a timestamp that isn't at UTC midnight", () => {
            process.env.TZ = "America/New_York";
            const wrapper = inForm(() => <VqDatePicker name="d" />, {
                initialValues: { d: "2024-01-15T03:00:00Z" }
            });
            expect(day(shown(wrapper) as Date)).toEqual([2024, 1, 14]);
        });

        it.each(["not a date", "", null])("shows nothing for %j", (value) => {
            const wrapper = inForm(() => <VqDatePicker name="d" />, {
                initialValues: { d: value }
            });
            expect(shown(wrapper)).toBeNull();
            expect(wrapper.find("input").element.value).toBe("");
        });

        it("passes every selected date in multiple mode", () => {
            const wrapper = inForm(() => <VqDatePicker name="d" multiple />, {
                initialValues: { d: ["2024-01-15", "2024-01-16"] }
            });
            expect((shown(wrapper) as Date[]).map(day)).toEqual([
                [2024, 1, 15],
                [2024, 1, 16]
            ]);
            expect(wrapper.findComponent(VDateInput).props("multiple")).toBe(true);
        });

        describe("value stored after picking a date", () => {
            beforeEach(() => {
                process.env.TZ = "Asia/Kolkata";
            });

            const pick = async (props: Record<string, unknown>, picked: unknown) => {
                vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
                const wrapper = inForm(() => <VqDatePicker name="d" {...props} />);
                wrapper.findComponent(VDateInput).vm.$emit("update:modelValue", picked);
                await flushPromises();
                await wrapper.find("form").trigger("submit");
                await settle();
                return vi.mocked(useAsyncAxios).mock.calls[0][1]!.data as { d: unknown };
            };

            it("is the picked calendar day by default, even east of Greenwich", async () => {
                const { d } = await pick({}, new Date(2024, 0, 15));
                expect(d).toBe("2024-01-15");
            });

            it("stays a Date with :date-only=false", async () => {
                const picked = new Date(2024, 0, 15);
                const { d } = await pick({ dateOnly: false }, picked);
                expect(d).toEqual(picked);
                // Why it isn't the default: local midnight serializes to the previous day.
                expect(JSON.stringify(d)).toBe('"2024-01-14T18:30:00.000Z"');
            });

            it("maps every date in multiple mode", async () => {
                const { d } = await pick({ multiple: true }, [
                    new Date(2024, 0, 15),
                    new Date(2024, 0, 16)
                ]);
                expect(d).toEqual(["2024-01-15", "2024-01-16"]);
            });

            // Not `undefined`, which JSON leaves out: the server would keep the old date.
            it("stores null when the input is cleared", async () => {
                const { d } = await pick({}, null);
                expect(d).toBeNull();
            });
        });

        // Such as Dayjs or Luxon, set with `createVuetify({ date: { adapter } })`.
        it("works with the dates of the app's date library", async () => {
            class LibraryDate {
                constructor(readonly native: Date) {}
            }
            const wrap = (value: unknown) =>
                value instanceof Date ? new LibraryDate(value) : value;
            const unwrap = (value: unknown) =>
                value instanceof LibraryDate ? value.native : value;
            /** Vuetify's own adapter, but the dates it gives and takes are LibraryDates. */
            const adapter = new Proxy(new VuetifyDateAdapter({ locale: "en-US" }) as any, {
                get: (own, key) =>
                    key === "toJsDate"
                        ? (date: LibraryDate) => date.native
                        : typeof own[key] !== "function"
                          ? own[key]
                          : (...args: unknown[]) => wrap(own[key](...args.map(unwrap)))
            });
            const wrapper = mount(VqForm, {
                props: { action: "x", initialValues: { d: "2024-01-15" } },
                slots: { default: () => <VqDatePicker name="d" /> },
                global: { plugins: [createVuetify({ date: { adapter } }), pinia] }
            });
            const text = () => wrapper.find("input").element.value;
            expect(text()).toBe("01/15/2024");

            const picked = new LibraryDate(new Date(2024, 0, 20));
            wrapper.findComponent(VDateInput).vm.$emit("update:modelValue", picked);
            await settle();
            expect(text()).toBe("01/20/2024");
            expect((wrapper.vm as unknown as VqForm).values).toEqual({ d: "2024-01-20" });
        });

        it("passes VDateInput's own props through", () => {
            const wrapper = inForm(() => (
                <VqDatePicker name="d" label="Birthday" variant="outlined" min="2024-01-01" />
            ));
            const input = wrapper.findComponent(VDateInput);
            expect(input.props("label")).toBe("Birthday");
            expect(input.props("variant")).toBe("outlined");
            expect(input.props("min")).toBe("2024-01-01");
        });

        it("shows a validation error", async () => {
            const wrapper = inForm(() => <VqDatePicker name="d" />, {
                validationSchema: object({ d: string().required("Pick a date") })
            });
            await wrapper.find("form").trigger("submit");
            await settle();
            expect(wrapper.findComponent(VDateInput).props("errorMessages")).toEqual([
                "Pick a date"
            ]);
            expect(wrapper.text()).toContain("Pick a date");
        });
    });

    describe("VqTimePicker", () => {
        const mountTime = async (attrs: object = {}, formProps: Record<string, unknown> = {}) => {
            const wrapper = mount(VqForm, {
                props: { action: "x", ...formProps },
                slots: { default: () => <VqTimePicker name="t" {...attrs} /> },
                global: { plugins: [vuetify, pinia] },
                attachTo: document.body
            });
            await settle();
            const form = wrapper.vm as unknown as VqFormExposed;
            return { wrapper, form, input: wrapper.find("input").element };
        };
        const leave = async (input: HTMLInputElement) => {
            input.blur();
            await settle();
        };

        it.each([
            ["0930p", {}, "09:30 PM", "21:30"],
            ["2130", { format: "24hr" }, "21:30", "21:30"],
            ["213015", { format: "24hr", useSeconds: true }, "21:30:15", "21:30:15"]
        ])("stores %s typed with %o", async (keys, attrs, shown, stored) => {
            const { wrapper, form, input } = await mountTime(attrs);
            input.focus();
            await typeKeys(input, keys);
            await leave(input);
            expect(input.value).toBe(shown);
            expect(form.values).toEqual({ t: stored });
            wrapper.unmount();
        });

        // VTimeInput writes its text back on every blur, and its picker the time it opens with.
        it.each([undefined, null, "", "9:30", "09:30", "09:30:15", "9:30 AM", "25:00"])(
            "leaves %j as it is when the user only passes through the field",
            async (t) => {
                for (const attrs of [{}, { useSeconds: true }]) {
                    const { wrapper, form, input } = await mountTime(attrs, {
                        initialValues: { t }
                    });
                    input.focus();
                    await settle();
                    await leave(input);
                    expect(form.values).toEqual({ t });
                    expect(form.meta).toMatchObject({ dirty: false, touched: true });
                    wrapper.unmount();
                }
            }
        );

        it("shows a time as a database sends it, in the format of Vuetify's locale", async () => {
            const { wrapper, input } = await mountTime({}, { initialValues: { t: "21:30:00" } });
            expect(input.value).toBe("09:30 PM");
            wrapper.unmount();
        });

        it("stores the time picked in its menu", async () => {
            const { wrapper, form, input } = await mountTime();
            await wrapper.find("input").trigger("click");
            wrapper.findComponent(VTimePicker).vm.$emit("update:modelValue", "09:30");
            await settle();
            expect(input.value).toBe("09:30 AM");
            expect(form.values).toEqual({ t: "09:30" });
            wrapper.unmount();
        });

        it("isn't left while the user picks a time in its menu", async () => {
            const { wrapper, form, input } = await mountTime(
                { rules: [(v: unknown) => !!v || "Required"] },
                { validateOn: "blur" }
            );
            input.focus();
            await wrapper.find("input").trigger("click");
            const hour = document.querySelector<HTMLInputElement>(".v-time-picker input")!;
            hour.focus();
            await settle();
            expect(document.activeElement).toBe(hour);
            expect(form.meta.touched).toBe(false);
            expect(wrapper.text()).not.toContain("Required");

            wrapper.findComponent(VMenu).vm.$emit("update:modelValue", false);
            await settle();
            expect(form.meta.touched).toBe(true);
            expect(wrapper.text()).toContain("Required");
            wrapper.unmount();
        });

        it("sends attrs to the text field, and menu-props and picker-props where they say", async () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const { wrapper, input } = await mountTime({
                id: "at",
                label: "Starts at",
                variant: "outlined",
                format: "24hr",
                menuProps: { location: "top" },
                pickerProps: { variant: "dial" }
            });
            expect(input.id).toBe("at");
            expect(wrapper.findComponent(VTextField).props("variant")).toBe("outlined");
            expect(wrapper.findComponent(VMenu).props("location")).toBe("top");

            await wrapper.find("input").trigger("click");
            expect(wrapper.findComponent(VTimePicker).props()).toMatchObject({
                format: "24hr",
                variant: "dial"
            });
            expect(warn.mock.calls.flat().join(" ")).not.toContain("Extraneous");
            warn.mockRestore();
            wrapper.unmount();
        });

        it("keeps its menu next to a default slot, as VDateInput does", async () => {
            const wrapper = inForm(() => (
                <VqTimePicker name="t">{{ default: () => <i class="hint">24h</i> }}</VqTimePicker>
            ));
            expect(wrapper.find(".v-field .hint").text()).toBe("24h");
            await wrapper.find("input").trigger("click");
            expect(wrapper.findComponent(VTimePicker).exists()).toBe(true);
        });

        it("follows a read-only form, unless it says otherwise", async () => {
            for (const [attrs, readOnly] of [
                [{}, true],
                [{ readonly: false }, false]
            ] as const) {
                const { wrapper, input } = await mountTime(attrs, { readonly: true });
                expect(input.readOnly).toBe(readOnly);
                wrapper.unmount();
            }
        });

        it("stores null when cleared with the clear icon", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
            const wrapper = inForm(() => <VqTimePicker name="t" clearable />, {
                initialValues: { t: "10:30" }
            });
            await wrapper.find(".v-field__clearable .v-icon").trigger("click");
            await flushPromises();

            expect(wrapper.find("input").element.value).toBe("");
            await wrapper.find("form").trigger("submit");
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toStrictEqual({ t: null });
        });

        it("stores null when its text is deleted", async () => {
            const { wrapper, form, input } = await mountTime({}, { initialValues: { t: "10:30" } });
            input.focus();
            input.select();
            const init = { inputType: "deleteContentBackward", bubbles: true };
            input.dispatchEvent(new InputEvent("beforeinput", { ...init, cancelable: true }));
            input.value = "";
            input.dispatchEvent(new InputEvent("input", init));
            await leave(input);
            expect(form.values).toEqual({ t: null });
            wrapper.unmount();
        });
    });

    describe("VqFileInput", () => {
        const required = "Attachment is required";
        const file = new File(["x"], "a.txt");
        const mountFile = (props: Record<string, unknown>) =>
            inForm(() => <VqFileInput name="avatar" />, props);

        it("stores the value at `name`, so a `name` schema validates it", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
            const wrapper = mountFile({
                validationSchema: object({ avatar: mixed().required(required) })
            });

            await wrapper.find("form").trigger("submit");
            await settle();
            expect(useAsyncAxios).not.toHaveBeenCalled();
            expect(wrapper.text()).toContain(required);

            wrapper.findComponent(VFileInput).vm.$emit("update:modelValue", file);
            await settle();
            expect(wrapper.text()).not.toContain(required);

            await wrapper.find("form").trigger("submit");
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ avatar: file });
        });

        it("shows a server error reported on `name`", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValue(
                validationError({ errors: { avatar: ["Too large"] }, message: "bad" }) as never
            );
            const wrapper = mountFile({});

            await wrapper.find("form").trigger("submit");
            await settle();

            expect(wrapper.text()).toContain("Too large");
        });

        it('keeps the 0.x payload key with name="avatar[file]"', async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
            const wrapper = inForm(() => <VqFileInput name="avatar[file]" />, {});

            wrapper.findComponent(VFileInput).vm.$emit("update:modelValue", file);
            await settle();
            await wrapper.find("form").trigger("submit");
            await settle();

            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({
                "avatar[file]": file
            });
        });

        it("clears a server error on `name` when no schema is set", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValue(
                validationError({ errors: { avatar: ["Too large"] }, message: "bad" }) as never
            );
            const wrapper = mountFile({});
            await wrapper.find("form").trigger("submit");
            await settle();
            expect(wrapper.text()).toContain("Too large");

            wrapper.findComponent(VFileInput).vm.$emit("update:modelValue", file);
            await settle();

            expect(wrapper.text()).not.toContain("Too large");
        });

        it("still works outside a form without a warning", () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            mount(VqFileInput, {
                props: { name: "avatar" },
                global: { plugins: [vuetify] }
            });
            expect(warn.mock.calls.flat().join(" ")).not.toContain("injection");
            warn.mockRestore();
        });
    });

    describe("VqFileUpload", () => {
        const file = new File(["x"], "report.pdf");

        it("submits the files it is given and shows a 422 error on them", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValue(
                validationError({ errors: { docs: ["Only images"] } }) as never
            );
            const wrapper = inForm(() => <VqFileUpload name="docs" multiple />);
            wrapper.findComponent(VFileUpload).vm.$emit("update:modelValue", [file]);
            await settle();
            await wrapper.find("form").trigger("submit");
            await settle();

            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ docs: [file] });
            expect(wrapper.findComponent(VFileUpload).props("errorMessages")).toEqual([
                "Only images"
            ]);
        });

        it("validates against a `name` schema", async () => {
            const wrapper = inForm(() => <VqFileUpload name="docs" />, {
                validationSchema: object({ docs: mixed().required("Add a file") })
            });
            await wrapper.find("form").trigger("submit");
            await settle();

            expect(useAsyncAxios).not.toHaveBeenCalled();
            expect(wrapper.text()).toContain("Add a file");
        });
    });

    describe.each([
        ["VqDatePicker", VqDatePicker, VDatePicker, "button"],
        ["VqTimePicker", VqTimePicker, VTimePicker, "input"]
    ] as [string, Component, Component, string][])(
        "%s, with its menu open",
        (_name, Field, Picker, selector) => {
            const mountOpened = async () => {
                const menu = ref(false);
                const wrapper = mount(
                    () => (
                        <VqForm action="x" validateOn="blur">
                            {h(Field, {
                                name: "f",
                                rules: [(v: unknown) => !!v || "Required"],
                                menu: menu.value,
                                "onUpdate:menu": (open: boolean) => (menu.value = open)
                            })}
                        </VqForm>
                    ),
                    { global: { plugins: [vuetify, pinia] }, attachTo: document.body }
                );
                const input = wrapper.find("input").element;
                input.focus();
                await wrapper.find("input").trigger("click");
                await settle();
                expect(menu.value).toBe(true);
                return { wrapper, menu, input };
            };

            it("isn't left when the focus moves into the menu, only when the menu closes", async () => {
                const { wrapper } = await mountOpened();
                const control = wrapper.findComponent(Picker).find<HTMLElement>(selector).element;
                control.focus();
                await settle();
                expect(document.activeElement).toBe(control);
                expect(wrapper.text()).not.toContain("Required");

                wrapper.findComponent(VMenu).vm.$emit("update:modelValue", false);
                await settle();
                expect(wrapper.text()).toContain("Required");
                wrapper.unmount();
            });

            it("is left as usual after the app closed the menu with v-model:menu", async () => {
                const { wrapper, menu, input } = await mountOpened();
                menu.value = false;
                await settle();
                expect(wrapper.text()).not.toContain("Required");
                input.blur();
                await settle();
                expect(wrapper.text()).toContain("Required");
                wrapper.unmount();
            });
        }
    );

    describe("VqColorPicker", () => {
        it("renders a VColorInput bound to the field", () => {
            const wrapper = inForm(() => <VqColorPicker name="c" label="Colour" />, {
                initialValues: { c: "#ff0000" }
            });
            const input = wrapper.findComponent(VColorInput);
            expect(input.props("modelValue")).toBe("#ff0000");
            expect(input.props("label")).toBe("Colour");
        });

        it("stores a typed colour", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({} as never);
            const wrapper = inForm(() => <VqColorPicker name="c" />);
            await wrapper.find("input").setValue("#00ff00");
            await wrapper.find("form").trigger("submit");
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ c: "#00ff00" });
        });

        it("isn't left while the user picks a colour in its menu", async () => {
            const onMenu = vi.fn();
            const wrapper = mount(VqForm, {
                props: { action: "x", validateOn: "blur" },
                slots: {
                    default: () => (
                        <VqColorPicker
                            name="c"
                            rules={[(v: unknown) => !!v || "Required"]}
                            // The app's own menu props still reach the menu.
                            menu-props={{ location: "top", "onUpdate:modelValue": onMenu }}
                        />
                    )
                },
                global: { plugins: [vuetify, pinia] },
                attachTo: document.body
            });
            const form = wrapper.vm as unknown as VqFormExposed;
            wrapper.find("input").element.focus();
            await wrapper.find("input").trigger("click");
            await settle();
            expect(wrapper.findComponent(VMenu).props("location")).toBe("top");
            const hue = document.querySelector<HTMLInputElement>(".v-color-picker input")!;
            hue.focus();
            await settle();
            expect(document.activeElement).toBe(hue);
            expect(form.meta.touched).toBe(false);
            expect(wrapper.text()).not.toContain("Required");

            wrapper.findComponent(VMenu).vm.$emit("update:modelValue", false);
            await settle();
            expect(onMenu).toHaveBeenCalledWith(false);
            expect(form.meta.touched).toBe(true);
            expect(wrapper.text()).toContain("Required");
            wrapper.unmount();
        });

        it("is left when its text field loses focus with the menu closed", async () => {
            const wrapper = mount(VqForm, {
                props: { action: "x", validateOn: "blur" },
                slots: {
                    default: () => (
                        <VqColorPicker name="c" rules={[(v: unknown) => !!v || "Required"]} />
                    )
                },
                global: { plugins: [vuetify, pinia] },
                attachTo: document.body
            });
            wrapper.find("input").element.focus();
            await settle();
            expect(wrapper.text()).not.toContain("Required");
            wrapper.find("input").element.blur();
            await settle();
            expect(wrapper.text()).toContain("Required");
            wrapper.unmount();
        });
    });

    describe("VqOtpInput", () => {
        const boxes = (wrapper: ReturnType<typeof inForm>) =>
            wrapper.findAll(".v-otp-input__field").map((box) => box.text());

        it("keeps a value from initialValues", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />, {
                initialValues: { otp: "123456" }
            });
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);

            await wrapper.find("form").trigger("submit");
            await flushPromises();

            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ otp: "123456" });
        });

        it("submits an empty string when left empty", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({} as never);
            const wrapper = inForm(() => <VqOtpInput name="otp" />);
            await wrapper.find("form").trigger("submit");
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ otp: "" });
        });

        it("shows a number from initialValues, such as 1234 from the server, in its boxes", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" length={4} />, {
                initialValues: { otp: 1234 }
            });
            await flushPromises();
            expect(boxes(wrapper)).toEqual(["1", "2", "3", "4"]);
        });

        it("keeps a message row like the other fields, so an error doesn't shift the layout", () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />);
            expect(wrapper.find(".v-input__details").exists()).toBe(true);
            const hidden = inForm(() => <VqOtpInput name="otp" hide-details />);
            expect(hidden.find(".v-input__details").exists()).toBe(false);
            expect(hidden.find(".v-otp-input").attributes()).not.toHaveProperty("hide-details");
        });

        it("takes the message props of the other fields, which VOtpInput lacks", async () => {
            const wrapper = inForm(() => (
                <VqOtpInput
                    name="otp"
                    hint="Sent by SMS"
                    max-errors={2}
                    error-messages={["Expired", "Ask for a new one"]}
                    readonly
                />
            ));
            const text = () => wrapper.find(".v-input__details").text();
            expect(text()).toContain("Expired");
            expect(text()).toContain("Ask for a new one");
            expect(wrapper.find(".v-otp-input").attributes()).not.toHaveProperty("hint");
            expect(wrapper.find(".v-otp-input__input").attributes()).toHaveProperty("readonly");
        });

        it("shows its hint while focused, or always with persistent-hint", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" hint="Sent by SMS" />);
            expect(wrapper.text()).not.toContain("Sent by SMS");
            wrapper.findComponent(VOtpInput).vm.$emit("update:focused", true);
            await flushPromises();
            expect(wrapper.find(".v-input__details").text()).toBe("Sent by SMS");
            const persistent = inForm(() => (
                <VqOtpInput name="otp" hint="Sent by SMS" persistent-hint />
            ));
            expect(persistent.text()).toContain("Sent by SMS");
        });

        it("follows the form's disabled and readonly", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" length={4} />, { disabled: true });
            expect(wrapper.findComponent(VOtpInput).props("disabled")).toBe(true);
            await wrapper.setProps({ disabled: false, readonly: true });
            expect(wrapper.findComponent(VOtpInput).props("disabled")).toBe(false);
            expect(wrapper.find(".v-otp-input__input").attributes()).toHaveProperty("readonly");
            // VOtpInput takes a paste even when read-only; the value still doesn't change.
            const paste = () =>
                wrapper.find(".v-otp-input__input").trigger("paste", {
                    clipboardData: { getData: () => "1234" }
                });
            await paste();
            expect(boxes(wrapper)).toEqual(["", "", "", ""]);
            await wrapper.setProps({ readonly: false });
            await paste();
            expect(boxes(wrapper)).toEqual(["1", "2", "3", "4"]);
        });

        it("displays the validation message", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />, {
                validationSchema: object({ otp: string().required("Code is required") })
            });
            const inErrorState = () => [
                wrapper.find(".v-input").classes().includes("v-input--error"),
                wrapper.find(".v-field").classes().includes("v-field--error")
            ];
            expect(inErrorState()).toEqual([false, false]);

            await wrapper.find("form").trigger("submit");
            await settle();

            expect(wrapper.text()).toContain("Code is required");
            // The message and the boxes, as Vuetify's own fields show it.
            expect(inErrorState()).toEqual([true, true]);
        });
    });

    describe("VqAutocomplete", () => {
        const mountField = (props: Record<string, unknown>) =>
            mount(VqAutocomplete, {
                props: { name: "c", ...props },
                global: { plugins: [vuetify] }
            });

        it("reflects later changes to the items prop", async () => {
            const wrapper = mountField({ items: ["a"] });
            await wrapper.setProps({ items: ["a", "b"] });
            expect(wrapper.findComponent(VAutocomplete).props("items")).toEqual(["a", "b"]);
        });

        it("reads a null items prop as no items instead of throwing", async () => {
            const wrapper = mountField({ items: null });
            await wrapper.find("input").trigger("focus");
            await flushPromises();
            expect(wrapper.findComponent(VAutocomplete).props("items")).toEqual([]);
        });

        it("refetches when action changes", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: { data: ["x"] } } as never);
            const wrapper = mountField({ action: "one" });
            await flushPromises();

            vi.mocked(useAsyncAxios).mockResolvedValue({ data: { data: ["y"] } } as never);
            await wrapper.setProps({ action: "two" });
            await flushPromises();

            expect(vi.mocked(useAsyncAxios).mock.calls[1][0]).toBe("two");
            expect(wrapper.findComponent(VAutocomplete).props("items")).toEqual(["y"]);
        });

        it("cancels the request once it has no action", async () => {
            vi.mocked(useAsyncAxios).mockImplementation(
                ((_url: string, { signal }: { signal: AbortSignal }) =>
                    new Promise((_resolve, reject) =>
                        signal.addEventListener("abort", () =>
                            reject(Object.assign(new Error("canceled"), { name: "CanceledError" }))
                        )
                    )) as never
            );
            const wrapper = mountField({ action: "one", items: ["a"] });
            const input = wrapper.findComponent(VAutocomplete);
            await flushPromises();
            expect(input.props("loading")).toBe(true);
            await wrapper.setProps({ action: undefined });
            await flushPromises();
            expect(input.props("loading")).toBe(false);
            expect(wrapper.emitted("error")).toBeUndefined();
        });

        it("stops showing a failed fetch's error once it has no action", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValue(new Error("down") as never);
            const wrapper = mountField({ action: "one", items: ["a"], onError: () => {} });
            // The error goes above the options, in the menu.
            const errorShown = () =>
                "prepend-item" in wrapper.findComponent(VAutocomplete).vm.$slots;
            await flushPromises();
            expect(errorShown()).toBe(true);
            await wrapper.setProps({ action: undefined });
            expect(errorShown()).toBe(false);
        });

        it("emits error when the fetch fails", async () => {
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
            const failure = new Error("down");
            vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);

            const wrapper = mountField({ action: "one" });
            await flushPromises();

            expect(wrapper.emitted("error")?.[0]).toEqual([failure]);
            errorSpy.mockRestore();
        });

        it("does not emit error for an aborted fetch", async () => {
            vi.mocked(useAsyncAxios).mockRejectedValue(
                Object.assign(new Error("canceled"), { name: "CanceledError" }) as never
            );
            const wrapper = mountField({ action: "one" });
            await flushPromises();
            expect(wrapper.emitted("error")).toBeUndefined();
        });
    });

    describe("VqSubmitBtn", () => {
        const mountBtn = (options: Record<string, unknown> = {}) =>
            mount(VqSubmitBtn, { global: { plugins: [vuetify, pinia] }, ...options });

        it("does not warn about a missing injection outside a form", () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            mountBtn();
            expect(warn.mock.calls.flat().join(" ")).not.toContain("injection");
            warn.mockRestore();
        });

        it("forwards named slots to VBtn", () => {
            const wrapper = mountBtn({ slots: { prepend: () => <i class="icon" /> } });
            expect(wrapper.find(".v-btn__prepend .icon").exists()).toBe(true);
            expect(wrapper.text()).toContain("Submit");
        });
    });
});
