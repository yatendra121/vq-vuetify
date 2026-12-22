import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import {
    VAutocomplete,
    VColorInput,
    VDateInput,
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
import { useFormStore } from "../../../stores/form";
import { httpError } from "../../../__tests__/httpError";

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

        it("shows nothing for an unparseable value", () => {
            const wrapper = inForm(() => <VqDatePicker name="d" />, {
                initialValues: { d: "not a date" }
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
        it.each([" ", "ArrowDown"])("opens on %j", async (key) => {
            const wrapper = inForm(() => <VqTimePicker name="t" />);
            await wrapper.find("input").trigger("keydown", { key });
            await flushPromises();
            expect(wrapper.findComponent(VMenu).props("modelValue")).toBe(true);
        });

        it.each([{ disabled: true }, { readonly: true }])(
            "doesn't open in a form with %o",
            async (formProps) => {
                const wrapper = inForm(() => <VqTimePicker name="t" />, formProps);
                await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
                await flushPromises();
                expect(wrapper.findComponent(VMenu).props("modelValue")).toBe(false);
                expect(wrapper.findComponent(VMenu).props("disabled")).toBe(true);
            }
        );

        it("lets its own readonly=false win over the form's", () => {
            const wrapper = inForm(() => <VqTimePicker name="t" readonly={false} />, {
                readonly: true
            });
            expect(wrapper.findComponent(VMenu).props("disabled")).toBe(false);
        });

        it("shows a clock icon, like VDateInput's calendar", () => {
            const wrapper = inForm(() => <VqTimePicker name="t" />);
            expect(wrapper.findComponent(VTextField).props("prependIcon")).toBe("$clock");
        });

        it("leaves Enter and other keys alone", async () => {
            const wrapper = inForm(() => <VqTimePicker name="t" />);
            await wrapper.find("input").trigger("keydown", { key: "Enter" });
            await wrapper.find("input").trigger("keydown", { key: "a" });
            await flushPromises();
            expect(wrapper.findComponent(VMenu).props("modelValue")).toBe(false);
        });

        it("sends attrs to the text field and picker-props to the picker", async () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const wrapper = inForm(() => (
                <VqTimePicker
                    id="at"
                    name="t"
                    label="Starts at"
                    variant="outlined"
                    pickerProps={{ format: "24hr" }}
                />
            ));
            expect(wrapper.find("input").attributes("id")).toBe("at");
            expect(wrapper.findComponent(VTextField).props("variant")).toBe("outlined");

            wrapper.findComponent(VMenu).vm.$emit("update:modelValue", true);
            await flushPromises();
            expect(wrapper.findComponent(VTimePicker).props("format")).toBe("24hr");
            expect(warn.mock.calls.flat().join(" ")).not.toContain("Extraneous");
            warn.mockRestore();
        });

        it("opens from the keyboard with Space or ArrowDown, but not in a locked form", async () => {
            const open = inForm(() => <VqTimePicker name="t" />);
            await open.find("input").trigger("keydown", { key: " " });
            expect(open.find("input").attributes("aria-expanded")).toBe("true");

            for (const props of [{ disabled: true }, { readonly: true }]) {
                const locked = inForm(() => <VqTimePicker name="t" />, props);
                await locked.find("input").trigger("keydown", { key: "ArrowDown" });
                expect(locked.find("input").attributes("aria-expanded")).toBe("false");
            }
        });

        it("passes menu-props to its VMenu, over its own defaults", () => {
            const wrapper = inForm(() => (
                <VqTimePicker name="t" menuProps={{ location: "top", minWidth: 320 }} />
            ));
            expect(wrapper.findComponent(VMenu).props()).toMatchObject({
                location: "top",
                minWidth: 320,
                closeOnContentClick: false
            });
        });

        it("stores the picked time", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
            const wrapper = inForm(() => <VqTimePicker name="t" />);
            wrapper.findComponent(VMenu).vm.$emit("update:modelValue", true);
            await flushPromises();
            wrapper.findComponent(VTimePicker).vm.$emit("update:modelValue", "09:30");
            await flushPromises();

            expect(wrapper.find("input").element.value).toBe("09:30");
            await wrapper.find("form").trigger("submit");
            await settle();
            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ t: "09:30" });
        });

        it("keeps its menu next to a default slot, as VDateInput does", async () => {
            const wrapper = inForm(() => (
                <VqTimePicker name="t">{{ default: () => <i class="hint">24h</i> }}</VqTimePicker>
            ));
            expect(wrapper.find(".v-field .hint").text()).toBe("24h");
            await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
            expect(wrapper.findComponent(VTimePicker).exists()).toBe(true);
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

    describe("VqColorPicker", () => {
        it("renders a VColorInput bound to the field", () => {
            const wrapper = inForm(() => <VqColorPicker name="c" label="Colour" />, {
                initialValues: { c: "#ff0000" }
            });
            const input = wrapper.findComponent(VColorInput);
            expect(input.props("modelValue")).toBe("#ff0000");
            expect(input.props("label")).toBe("Colour");
        });
    });

    describe("VqOtpInput", () => {
        it("keeps a value from initialValues", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />, {
                initialValues: { otp: "123456" }
            });
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);

            await wrapper.find("form").trigger("submit");
            await flushPromises();

            expect(vi.mocked(useAsyncAxios).mock.calls[0][1]!.data).toEqual({ otp: "123456" });
        });

        it("shows a number from initialValues, such as 1234 from the server, in its boxes", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" length={4} />, {
                initialValues: { otp: 1234 }
            });
            await flushPromises();
            expect(wrapper.findComponent(VOtpInput).props("modelValue")).toBe("1234");
        });

        it("keeps a message row like the other fields, so an error doesn't shift the layout", () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />);
            expect(wrapper.find(".v-input__details").exists()).toBe(true);
            const hidden = inForm(() => <VqOtpInput name="otp" hide-details />);
            expect(hidden.find(".v-input__details").exists()).toBe(false);
            expect(hidden.find(".v-otp-input").attributes()).not.toHaveProperty("hide-details");
        });

        it("follows the form's disabled and readonly", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" length={4} />, { disabled: true });
            expect(wrapper.findComponent(VOtpInput).props("disabled")).toBe(true);
            await wrapper.setProps({ disabled: false, readonly: true });
            expect(wrapper.findComponent(VOtpInput).props("disabled")).toBe(false);
            expect(wrapper.find(".v-otp-input__input").attributes()).toHaveProperty("readonly");
            // A paste goes past `readonly`; the value still doesn't change.
            wrapper.findComponent(VOtpInput).vm.$emit("update:modelValue", "1234");
            await flushPromises();
            expect(wrapper.findComponent(VOtpInput).props("modelValue")).toBe("");
        });

        it("displays the validation message", async () => {
            const wrapper = inForm(() => <VqOtpInput name="otp" />, {
                validationSchema: object({ otp: string().required("Code is required") })
            });

            await wrapper.find("form").trigger("submit");
            // vee-validate debounces schema validation by 5ms.
            await new Promise((r) => setTimeout(r, 20));
            await flushPromises();

            expect(wrapper.text()).toContain("Code is required");
            // In the error state, as Vuetify's own fields show it.
            expect(wrapper.find(".v-input").classes()).toContain("v-input--error");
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

        it("shows loading for the form named by the form prop, outside any VqForm", () => {
            const store = useFormStore();
            store.addForm("outside");
            store.changeBusy("outside", true);

            const wrapper = mountBtn({ props: { form: "outside" } });

            expect(wrapper.find(".v-btn").classes()).toContain("v-btn--loading");
            expect(wrapper.find("button").attributes("form")).toBe("outside");
        });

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
