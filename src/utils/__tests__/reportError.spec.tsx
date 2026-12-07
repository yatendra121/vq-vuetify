import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { useReportError } from "../reportError";

// Reports a failure the way the components do, for `event`.
const Reporter = defineComponent({
    props: { event: { type: String, required: true }, error: { type: null, required: true } },
    setup(props) {
        const report = useReportError(props.event);
        return () => h("button", { onClick: () => report(props.error) });
    }
});

describe("useReportError", () => {
    afterEach(() => vi.restoreAllMocks());

    const run = async (event: string, listeners: Record<string, unknown> = {}) => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const error = new Error("down");
        const wrapper = mount(() => h(Reporter, { event, error, ...listeners }));
        await wrapper.find("button").trigger("click");
        return { errorSpy, error };
    };

    it("logs when nothing listens for the event", async () => {
        const { errorSpy, error } = await run("requestError");
        expect(errorSpy).toHaveBeenCalledWith(error);
    });

    it.each([
        ["@request-error / @requestError", { onRequestError: () => {} }],
        ["a kebab-case render-function listener", { "onRequest-error": () => {} }],
        ["a .once listener", { onRequestErrorOnce: () => {} }]
    ])("doesn't log with %s", async (_label, listeners) => {
        const { errorSpy } = await run("requestError", listeners);
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it("only counts a listener for its own event", async () => {
        const { errorSpy } = await run("error", { onRequestError: () => {} });
        expect(errorSpy).toHaveBeenCalled();
    });

    it("logs outside a component, where there are no listeners to read", () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        useReportError("error")("down");
        expect(errorSpy).toHaveBeenCalledWith("down");
    });
});
