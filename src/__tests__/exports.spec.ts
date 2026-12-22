import { describe, expect, it, vi } from "vitest";
import { createApp } from "vue";
import VqVuetify, * as lib from "..";

describe("public entry", () => {
    it("exports the documented components and helpers", () => {
        for (const name of [
            "VqForm",
            "VqDataTable",
            "VqDataTableItemAction",
            "VqMessageQueue",
            "VqList",
            "useVqForm",
            "useVqDataTable",
            "useVqList",
            "useMessageInstance",
            "useVqListControls",
            "collectVqHeaders",
            "setVqLocale"
        ]) {
            expect(lib).toHaveProperty(name);
        }
    });

    it("registers components only (not composables or helpers) on install", () => {
        const app = createApp({});
        const component = vi.spyOn(app, "component");

        app.use(VqVuetify);

        const registered = component.mock.calls.map(([name]) => name);
        expect(registered).toContain("VqForm");
        expect(registered).toContain("VqMessageQueue");
        expect(registered).toContain("VqDataTableItemAction");
        expect(registered).not.toContain("useVqForm");
        expect(registered).not.toContain("collectVqHeaders");
    });
});
