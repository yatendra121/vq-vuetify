import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { defineComponent, nextTick, reactive, ref } from "vue";
import { object, string } from "yup";

// Only the request is mocked; the real readErrorResponse runs.
vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { ApiResponse } from "@qnx/composables";
import { VqForm } from "../VqForm";
import { useVqForm } from "../useVqForm";
import { VqTextField } from "../../fields/VqTextField";
import { VqSubmitBtn } from "../VqSubmitBtn";
import { httpError } from "../../../__tests__/httpError";

const required = object({ email: string().required("Email is required") });

// vee-validate debounces schema validation by 5ms, past what flushPromises waits.
const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 20));
    await flushPromises();
};

describe("VqForm behaviour", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    const mountForm = (props: Record<string, unknown> = {}) =>
        mount(VqForm, {
            props: { id: "f", action: "users", ...props },
            slots: {
                default: () => [<VqTextField name="email" />, <VqSubmitBtn />]
            },
            global: { plugins: [vuetify, pinia] }
        });
    const isBusy = (wrapper: ReturnType<typeof mountForm>) =>
        wrapper.find(".v-btn").classes().includes("v-btn--loading");

    it("emits invalid when client validation fails, without a request", async () => {
        const wrapper = mountForm({ validationSchema: required });

        await wrapper.find("form").trigger("submit");
        await settle();

        expect(useAsyncAxios).not.toHaveBeenCalled();
        expect(wrapper.emitted("invalid")).toHaveLength(1);
        expect(wrapper.text()).toContain("Email is required");
    });

    it("emits requestError instead of an unhandled rejection on a 500", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const failure = httpError(500, "<html>Server Error</html>");
        vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);

        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        expect(wrapper.emitted("requestError")?.[0]).toEqual([failure]);
        expect(isBusy(wrapper)).toBe(false);
        errorSpy.mockRestore();
    });

    it("moves its busy and disabled state to a new id, so its submit button follows", async () => {
        const id = ref("a");
        const show = ref(true);
        const wrapper = mount(
            () => [
                show.value && <VqForm id={id.value} action="users" disabled />,
                <VqSubmitBtn form="a" />,
                <VqSubmitBtn form="b" />
            ],
            { global: { plugins: [vuetify, pinia] } }
        );
        const disabled = () => wrapper.findAll("button").map((b) => b.element.disabled);
        await flushPromises();
        expect(disabled()).toEqual([true, false]);

        id.value = "b";
        await flushPromises();
        expect(disabled()).toEqual([false, true]);

        show.value = false;
        await flushPromises();
        expect(disabled()).toEqual([false, false]);
    });

    it("keeps its submit button loading when its id changes during the request", async () => {
        vi.mocked(useAsyncAxios).mockReturnValue(new Promise(() => {}) as never);
        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();
        await wrapper.setProps({ id: "g" });
        await flushPromises();
        expect(isBusy(wrapper)).toBe(true);
    });

    // An inline `:initial-values="{ ... }"` is a new object on every parent render.
    const mountWithInlineValues = () => {
        const email = ref("a@b.c");
        const tick = ref(0);
        const Host = defineComponent({
            setup: () => () => (
                <div data-tick={tick.value}>
                    <VqForm id="f" action="users" initialValues={{ email: email.value }}>
                        <VqTextField name="email" />
                    </VqForm>
                </div>
            )
        });
        const wrapper = mount(Host, { global: { plugins: [vuetify, pinia] } });
        return { wrapper, email, tick };
    };

    it("keeps what was typed when the parent re-renders with equal initial-values", async () => {
        const { wrapper, tick } = mountWithInlineValues();
        await wrapper.find("input").setValue("typed@b.c");

        tick.value++;
        await flushPromises();

        expect(wrapper.find("input").element.value).toBe("typed@b.c");
    });

    it("resets to initial-values whose content changed", async () => {
        const { wrapper, email } = mountWithInlineValues();
        await wrapper.find("input").setValue("typed@b.c");

        email.value = "new@b.c";
        await flushPromises();

        expect(wrapper.find("input").element.value).toBe("new@b.c");
    });

    it("emits requestError for a network error", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const failure = new Error("Network Error");
        vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);

        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        expect(wrapper.emitted("requestError")?.[0]).toEqual([failure]);
        errorSpy.mockRestore();
    });

    it("emits requestError with an Error when the request rejects with something else", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(useAsyncAxios).mockRejectedValue("offline" as never);

        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        const [error] = wrapper.emitted("requestError")?.[0] as [Error];
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBe("offline");
        expect(error.cause).toBe("offline");
        errorSpy.mockRestore();
    });

    describe("logging a request error", () => {
        const submit = async (props: Record<string, unknown> = {}) => {
            const wrapper = mountForm(props);
            await wrapper.find("form").trigger("submit");
            await flushPromises();
            return wrapper;
        };

        it("logs it when nothing listens for request-error", async () => {
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
            const failure = new Error("Network Error");
            vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);

            await submit();

            expect(errorSpy).toHaveBeenCalledWith(failure);
            errorSpy.mockRestore();
        });

        it("doesn't log it when the app listens for request-error", async () => {
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
            const failure = new Error("Network Error");
            vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);
            const onRequestError = vi.fn();

            await submit({ onRequestError });

            expect(onRequestError).toHaveBeenCalledWith(failure);
            expect(errorSpy).not.toHaveBeenCalled();
            errorSpy.mockRestore();
        });

        it("logs a 422 without an error body when nothing listens", async () => {
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
            const failure = httpError(422);
            vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);

            await submit();

            expect(errorSpy).toHaveBeenCalledWith(failure);
            errorSpy.mockRestore();
        });
    });

    it("emits invalid with vee-validate's submission context", async () => {
        const wrapper = mountForm({ validationSchema: required });

        await wrapper.find("form").trigger("submit");
        await settle();

        const [context] = wrapper.emitted("invalid")?.[0] as [{ errors: Record<string, string> }];
        expect(context.errors).toEqual({ email: "Email is required" });
    });

    it("emits success with a readable ApiResponse for a null body", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue(null as never);
        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await settle();

        const [response] = wrapper.emitted("success")![0] as [ApiResponse];
        expect(response.getMessage()).toBeUndefined();
        expect(response.getErrors()).toEqual({});
    });

    it("emits requestError for a 422 whose body isn't an object", async () => {
        const failure = httpError(422, "Unprocessable");
        vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);
        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await settle();

        expect(wrapper.emitted("error")).toBeUndefined();
        expect(wrapper.emitted("requestError")?.[0]).toEqual([failure]);
    });

    it("emits requestError for a 422 without an error body", async () => {
        const failure = httpError(422);
        vi.mocked(useAsyncAxios).mockRejectedValue(failure as never);

        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        expect(wrapper.emitted("requestError")?.[0]).toEqual([failure]);
        expect(wrapper.emitted("error")).toBeUndefined();
    });

    it("reads a 401 like any other status", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(useAsyncAxios).mockRejectedValueOnce(
            httpError(401, { errorCode: "unauthenticated", error: "Log in first" }) as never
        );
        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        const [error] = wrapper.emitted("error")?.[0] ?? [];
        expect((error as ApiResponse).getError()).toBe("Log in first");

        const bare = httpError(401);
        vi.mocked(useAsyncAxios).mockRejectedValueOnce(bare as never);
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        expect(wrapper.emitted("requestError")?.[0]).toEqual([bare]);
        expect(isBusy(wrapper)).toBe(false);
        errorSpy.mockRestore();
    });

    it("emits success and server errors, showing field errors, under the correct spelling only", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValueOnce({ message: "ok" } as never);
        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        const [success] = wrapper.emitted("success")?.[0] ?? [];
        expect(success).toBeInstanceOf(ApiResponse);
        expect((success as ApiResponse).getMessage()).toBe("ok");
        expect(wrapper.emitted("submitedSuccess")).toBeUndefined();

        vi.mocked(useAsyncAxios).mockRejectedValueOnce(
            httpError(422, {
                errorCode: "validation_failed",
                message: "Invalid",
                errors: { email: ["Taken"] }
            }) as never
        );
        await wrapper.find("form").trigger("submit");
        await settle();

        expect(wrapper.emitted("error")).toHaveLength(1);
        expect(wrapper.emitted("submitedError")).toBeUndefined();
        expect(wrapper.text()).toContain("Taken");
    });

    it("emits error for a @qnx/response error body at another status, such as 409", async () => {
        vi.mocked(useAsyncAxios).mockRejectedValue(
            httpError(409, { errorCode: "conflict", error: "Already exists" }) as never
        );

        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        const [error] = wrapper.emitted("error")?.[0] ?? [];
        expect((error as ApiResponse).getErrorCode()).toBe("conflict");
        expect((error as ApiResponse).getError()).toBe("Already exists");
        expect(wrapper.emitted("requestError")).toBeUndefined();
    });

    it("ignores a second submit while the first request is running", async () => {
        let resolve: (value: unknown) => void = () => {};
        vi.mocked(useAsyncAxios).mockReturnValue(new Promise((r) => (resolve = r)) as never);

        const wrapper = mountForm();
        await wrapper.find("form").trigger("submit");
        await flushPromises();
        await wrapper.find("form").trigger("submit");
        await flushPromises();

        expect(useAsyncAxios).toHaveBeenCalledTimes(1);
        expect(isBusy(wrapper)).toBe(true);

        resolve({ data: {} });
        await flushPromises();
        expect(isBusy(wrapper)).toBe(false);
    });

    it("does not report a throwing success listener as a failed request", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
        const rejections: unknown[] = [];
        const onRejection = (reason: unknown) => rejections.push(reason);
        process.on("unhandledRejection", onRejection);
        const errorResponseHandler = vi.fn();
        const boom = new Error("handler bug");

        const wrapper = mountForm({
            errorResponseHandler,
            onSuccess: () => {
                throw boom;
            }
        });
        await wrapper.find("form").trigger("submit");
        await flushPromises();
        await new Promise((r) => setTimeout(r));
        process.off("unhandledRejection", onRejection);

        expect(errorResponseHandler).not.toHaveBeenCalled();
        expect(isBusy(wrapper)).toBe(false);
    });

    it("follows a validationSchema that changes after mount", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
        const wrapper = mountForm({ validationSchema: required });

        await wrapper.setProps({ validationSchema: object({ email: string() }) });
        await wrapper.find("form").trigger("submit");
        await settle();

        expect(useAsyncAxios).toHaveBeenCalledTimes(1);
    });

    it("clears a field error once the value is corrected", async () => {
        const wrapper = mountForm({ validationSchema: required });
        await wrapper.find("form").trigger("submit");
        await settle();
        expect(wrapper.text()).toContain("Email is required");

        await wrapper.find("input").setValue("a@b.c");
        await settle();

        expect(wrapper.text()).not.toContain("Email is required");
    });

    it("does not re-validate while the user first types", async () => {
        const wrapper = mountForm({ validationSchema: required });

        await wrapper.find("input").setValue("a");
        await wrapper.find("input").setValue("");
        await settle();

        expect(wrapper.text()).not.toContain("Email is required");
    });

    describe("valuesSchema", () => {
        const submittedValues = async (initialValues: object, valuesSchema: object) => {
            vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
            const wrapper = mountForm({ initialValues, valuesSchema });
            await wrapper.find("form").trigger("submit");
            await flushPromises();
            return vi.mocked(useAsyncAxios).mock.calls[0][1]!.data as Record<string, unknown>;
        };

        it("maps nested values to flat fields", async () => {
            const values = await submittedValues({ user: { name: "ann" } }, { name: "user.name" });
            expect(values.name).toBe("ann");
        });

        it("leaves a missing path undefined instead of the schema object", async () => {
            const values = await submittedValues({ user: {} }, { name: "user.name" });
            expect(values.name).toBeUndefined();
        });

        it("keeps array order for wildcard paths", async () => {
            const values = await submittedValues(
                { tags: [{ id: 1 }, { id: 2 }, { id: 3 }] },
                { tagIds: "tags.*.id" }
            );
            expect(values.tagIds).toEqual([1, 2, 3]);
        });

        it("does not throw on a wildcard over a missing array", async () => {
            const values = await submittedValues({}, { tagIds: "tags.*.id" });
            expect(values.tagIds).toBeUndefined();
        });
    });
});

describe("useVqForm", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    const mountComposable = (options: Record<string, unknown>) => {
        let form!: ReturnType<typeof useVqForm>;
        const Host = defineComponent({
            setup(_props, { attrs }) {
                form = useVqForm({ id: "edit", ...options });
                const Wrapper = form.wrapper as any;
                return () => (
                    <Wrapper action="users" {...attrs}>
                        <VqTextField name="email" />
                    </Wrapper>
                );
            }
        });
        const listeners = { onSuccess: vi.fn(), onKeydown: vi.fn() };
        const wrapper = mount(Host, {
            attrs: listeners,
            global: { plugins: [vuetify, pinia] }
        });
        return { wrapper, form, ...listeners };
    };

    it("applies plain-object initialValues without a watcher warning", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { wrapper } = mountComposable({ initialValues: { email: "a@b.c" } });
        await nextTick();

        expect(wrapper.find("input").element.value).toBe("a@b.c");
        expect(warn.mock.calls.flat().join(" ")).not.toContain("Invalid watch source");
        warn.mockRestore();
    });

    it("keeps what was typed when an initialValues getter re-runs with equal values", async () => {
        const user = ref({ email: "a@b.c", visits: 0 });
        const { wrapper } = mountComposable({
            initialValues: () => ({ email: user.value.email })
        });
        await wrapper.find("input").setValue("typed@b.c");

        // The getter re-runs, and returns the same email.
        user.value = { ...user.value, visits: 1 };
        await flushPromises();

        expect(wrapper.find("input").element.value).toBe("typed@b.c");
    });

    it("resets when reactive initialValues change in place", async () => {
        const values = reactive({ email: "a@b.c" });
        const { wrapper } = mountComposable({ initialValues: values });
        await wrapper.find("input").setValue("typed@b.c");

        values.email = "new@b.c";
        await flushPromises();

        expect(wrapper.find("input").element.value).toBe("new@b.c");
    });

    it("resets when an initialValues getter returns other values", async () => {
        const user = ref({ email: "a@b.c" });
        const { wrapper } = mountComposable({ initialValues: () => ({ ...user.value }) });
        await wrapper.find("input").setValue("typed@b.c");

        user.value = { email: "new@b.c" };
        await flushPromises();

        expect(wrapper.find("input").element.value).toBe("new@b.c");
    });

    it("maps initialValues with valuesSchema, at first and when they change", async () => {
        const user = ref({ contact: { email: "a@b.c" } });
        const { wrapper } = mountComposable({
            initialValues: user,
            valuesSchema: { email: "contact.email" }
        });
        expect(wrapper.find("input").element.value).toBe("a@b.c");

        user.value = { contact: { email: "new@b.c" } };
        await flushPromises();
        expect(wrapper.find("input").element.value).toBe("new@b.c");
    });

    it("works with no initialValues at all", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        mountComposable({});
        expect(warn.mock.calls.flat().join(" ")).not.toContain("Invalid watch source");
        warn.mockRestore();
    });

    it("sets the form id so an outside VqSubmitBtn can target it", () => {
        const { wrapper } = mountComposable({});
        expect(wrapper.find("form").attributes("id")).toBe("edit");
    });

    it("reset() restores the initial values, as on a VqForm ref", async () => {
        const { wrapper, form } = mountComposable({ initialValues: { email: "a@b.c" } });
        await wrapper.find("input").setValue("typed@b.c");
        form.reset();
        await flushPromises();
        expect(wrapper.find("input").element.value).toBe("a@b.c");
    });

    it("returns the form's values, errors and helpers", async () => {
        const { wrapper, form } = mountComposable({
            initialValues: { email: "a@b.c" },
            validationSchema: required
        });
        const input = wrapper.find("input").element;
        expect(form.values.email).toBe("a@b.c");
        expect(form.meta.value.dirty).toBe(false);

        form.setFieldValue("email", "field@b.c");
        await nextTick();
        expect(input.value).toBe("field@b.c");
        expect(form.meta.value.dirty).toBe(true);

        form.setValues({ email: "" });
        await nextTick();
        expect(input.value).toBe("");
        expect((await form.validate()).valid).toBe(false);
        expect(form.errors.value.email).toBe("Email is required");
        expect(wrapper.text()).toContain("Email is required");

        form.setErrors({ email: "Taken" });
        await nextTick();
        expect(wrapper.text()).toContain("Taken");
    });

    it("submits to its component's action, and passes attributes on to the form once", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ data: {} } as never);
        const { wrapper, onSuccess, onKeydown } = mountComposable({
            initialValues: { email: "a@b.c" }
        });
        const form = wrapper.find("form");
        await form.trigger("submit");
        await flushPromises();
        expect(vi.mocked(useAsyncAxios).mock.calls).toEqual([
            ["users", expect.objectContaining({ data: { email: "a@b.c" } })]
        ]);
        expect(onSuccess).toHaveBeenCalledTimes(1);

        await form.trigger("keydown");
        expect(onKeydown).toHaveBeenCalledTimes(1);
    });
});
