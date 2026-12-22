import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqForm, VqSelect, VqTextField, type VqFormSlotProps } from "../../..";
import { httpError } from "../../../__tests__/httpError";

const request = vi.mocked(useAsyncAxios);
const settle = async () => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};
const mountForm = (props: Record<string, unknown> = {}) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    return mount(
        () => (
            <VqForm action="users" {...props}>
                <VqTextField name="email" />
                <VqSelect name="tags" multiple items={["a", "b"]} />
            </VqForm>
        ),
        { global: { plugins: [createVuetify(), pinia] }, attachTo: document.body }
    );
};
const submit = async (props?: Record<string, unknown>) => {
    const wrapper = mountForm(props);
    await wrapper.find("form").trigger("submit");
    await settle();
    return wrapper;
};

beforeEach(() => {
    request.mockReset();
});
afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
});

describe("an error the fields don't show", () => {
    const forbidden = httpError(403, { message: "Not allowed.", errorCode: "forbidden" });
    const unknownField = httpError(422, {
        errors: { email: ["Taken."], "tags.0": ["Unknown tag."] }
    });
    const shown = httpError(422, { errors: { email: ["Taken."], tags: ["Unknown tag."] } });

    it.each([
        ["has no field errors", forbidden, 1],
        ["names a field the form doesn't have", unknownField, 1],
        ["is all on the fields", shown, 0]
    ])("is logged when nothing listens and it %s", async (_name, error, times) => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        request.mockRejectedValue(error);
        await submit();
        expect(log.mock.calls).toEqual(times ? [[error]] : []);
    });

    it("isn't logged when the app listens for error", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        const onError = vi.fn();
        request.mockRejectedValue(forbidden);
        await submit({ onError });
        expect(onError).toHaveBeenCalledOnce();
        expect(log).not.toHaveBeenCalled();
    });
});

describe("the form's slot", () => {
    const mountCounted = (Content: (form: VqFormSlotProps) => unknown) => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const updates: string[] = [];
        const wrapper = mount(
            () => (
                <VqForm action="users">
                    {{ default: (form: VqFormSlotProps) => Content(form) }}
                </VqForm>
            ),
            {
                global: {
                    plugins: [createVuetify(), pinia],
                    mixins: [
                        {
                            beforeUpdate(this: { $options: { name?: string }; name?: string }) {
                                if (this.$options.name === "VqTextField") updates.push(this.name!);
                            }
                        }
                    ]
                }
            }
        );
        return { wrapper, updates };
    };
    // Rules written inline are a new array, and so an update of the field, on every render.
    const fields = () =>
        ["a", "b", "c"].map((name) => <VqTextField name={name} rules={[(v) => v !== "bad"]} />);

    it("isn't rendered again while the user types, only the field is", async () => {
        const { wrapper, updates } = mountCounted(fields);
        await settle();
        updates.length = 0;

        await wrapper.find("input").setValue("x");
        await settle();
        expect(new Set(updates)).toEqual(new Set(["a"]));
    });

    it("still follows every slot prop it reads", async () => {
        let finish = (_value: unknown) => {};
        request.mockReturnValue(new Promise((resolve) => (finish = resolve)) as never);
        const { wrapper } = mountCounted((form) => [
            fields(),
            <output>
                {[form.values.a, form.errors.a, form.meta.dirty, form.loading].map(String).join()}
            </output>
        ]);
        const output = () => wrapper.find("output").text();
        await settle();
        expect(output()).toBe("undefined,undefined,false,false");

        await wrapper.find("input").setValue("x");
        await settle();
        expect(output()).toBe("x,undefined,true,false");

        await wrapper.find("form").trigger("submit");
        await settle();
        expect(output()).toBe("x,undefined,true,true");
        finish({ data: {} });
        await settle();
        expect(output()).toBe("x,undefined,true,false");

        const form = wrapper.findComponent({ name: "VqForm" }).vm as unknown as VqForm;
        form.setErrors({ a: "Taken." });
        await settle();
        expect(output()).toBe("x,Taken.,true,false");
    });
});

describe("method GET", () => {
    // A browser drops the body of a GET, and the values with it.
    it.each(["GET", "get"])("sends the values as the query: %s", async (method) => {
        request.mockResolvedValue({ data: {} } as never);
        await submit({
            method,
            action: "users?draft=1",
            initialValues: { email: "a@b.c", tags: ["a", "b"] }
        });
        const [url, config] = request.mock.calls[0]!;
        expect(decodeURIComponent(url)).toBe("users?draft=1&email=a@b.c&tags[0]=a&tags[1]=b");
        expect(config).toEqual({ method });
    });
});
