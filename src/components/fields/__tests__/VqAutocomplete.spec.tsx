import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { VAutocomplete } from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqAutocomplete } from "../VqAutocomplete";

// When given an `action`, VqAutocomplete fetches its option list on mount via
// useAsyncAxios and feeds `res.data.data` into the underlying VAutocomplete.
describe("VqAutocomplete (remote items)", () => {
    const vuetify = createVuetify();

    beforeEach(() => {
        vi.mocked(useAsyncAxios).mockReset();
    });

    const mountAutocomplete = (props: Record<string, unknown>) =>
        mount(VqAutocomplete, {
            props: { name: "country", ...props },
            global: { plugins: [vuetify] }
        });

    it("fetches options from `action` on mount and passes them to VAutocomplete", async () => {
        const options = [
            { title: "Alpha", value: 1 },
            { title: "Beta", value: 2 }
        ];
        vi.mocked(useAsyncAxios).mockResolvedValue({ data: { data: options } } as never);

        const wrapper = mountAutocomplete({ action: "countries" });
        await flushPromises();

        expect(useAsyncAxios).toHaveBeenCalledTimes(1);
        expect(vi.mocked(useAsyncAxios).mock.calls[0][0]).toBe("countries");

        const inner = wrapper.findComponent(VAutocomplete);
        expect(inner.props("items")).toEqual(options);
        expect(inner.props("loading")).toBe(false);
    });

    it("does not fetch when no `action` is provided", async () => {
        const wrapper = mountAutocomplete({ items: [{ title: "Static", value: 9 }] });
        await flushPromises();

        expect(useAsyncAxios).not.toHaveBeenCalled();
        expect(wrapper.findComponent(VAutocomplete).props("items")).toEqual([
            { title: "Static", value: 9 }
        ]);
    });

    it("drops the old endpoint's options when `action` changes", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(useAsyncAxios).mockResolvedValueOnce({
            data: [{ title: "Old", value: 1 }]
        } as never);
        const wrapper = mountAutocomplete({ action: "countries" });
        await flushPromises();

        vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("down") as never);
        await wrapper.setProps({ action: "cities" });
        await flushPromises();

        expect(wrapper.findComponent(VAutocomplete).props("items")).toEqual([]);
        errorSpy.mockRestore();
    });

    it("says that it's loading, then what the app says when there is no data", async () => {
        let answer = (_value: unknown) => {};
        vi.mocked(useAsyncAxios).mockReturnValue(
            new Promise((resolve) => (answer = resolve)) as never
        );
        mountAutocomplete({ action: "plans", "no-data-text": "No plans", menu: true });
        await flushPromises();
        const menu = () => document.querySelector(".v-autocomplete__content")!.textContent;
        expect(menu()).toBe("Loading items...");

        answer({ data: [] });
        await flushPromises();
        expect(menu()).toBe("No plans");
        document.body.innerHTML = "";
    });

    it("logs and recovers when the fetch rejects", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const error = new Error("network down");
        vi.mocked(useAsyncAxios).mockRejectedValue(error as never);

        const wrapper = mountAutocomplete({ action: "countries" });
        await flushPromises();

        expect(errorSpy).toHaveBeenCalledWith(error);
        // loading is cleared in finally even on failure
        expect(wrapper.findComponent(VAutocomplete).props("loading")).toBe(false);

        errorSpy.mockRestore();
    });

    it("doesn't log a failed fetch the app listens for with @error", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const error = new Error("network down");
        vi.mocked(useAsyncAxios).mockRejectedValue(error as never);
        const onError = vi.fn();

        mountAutocomplete({ action: "countries", onError });
        await flushPromises();

        expect(onError).toHaveBeenCalledWith(error);
        expect(errorSpy).not.toHaveBeenCalled();
        errorSpy.mockRestore();
    });
});
