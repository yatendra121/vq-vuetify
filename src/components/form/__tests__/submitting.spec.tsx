import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqForm, VqSelect, VqTextField } from "../../..";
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
