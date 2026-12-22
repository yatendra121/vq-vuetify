import { describe, expect, it, vi } from "vitest";
import { createApp } from "vue";
import VqVuetify, * as lib from "..";

const components = [
    "VqAutocomplete",
    "VqCheckbox",
    "VqColorPicker",
    "VqCombobox",
    "VqDataTable",
    "VqDataTableItemAction",
    "VqDatePicker",
    "VqFileInput",
    "VqFileUpload",
    "VqForm",
    "VqList",
    "VqListLoadMoreBtn",
    "VqMessageQueue",
    "VqNumberInput",
    "VqOtpInput",
    "VqRadioGroup",
    "VqRangeSlider",
    "VqSelect",
    "VqSerialNo",
    "VqSlider",
    "VqSubmitBtn",
    "VqSwitch",
    "VqTableFilter",
    "VqTextField",
    "VqTextarea",
    "VqTimePicker"
];
const helpers = [
    "collectVqHeaders",
    "default",
    "resetVqLocale",
    "setVqLocale",
    "useMessageInstance",
    "useVqDataTable",
    "useVqForm",
    "useVqList",
    "useVqListControls"
];

describe("public entry", () => {
    // The whole API: a name missing here breaks apps, and one added is there to stay.
    it("exports the documented components and helpers, and nothing internal", () => {
        expect(Object.keys(lib).sort()).toEqual([...components, ...helpers].sort());
    });

    it("registers every component, and only components, on install", () => {
        const app = createApp({});
        const component = vi.spyOn(app, "component");

        app.use(VqVuetify);

        expect(component.mock.calls.map(([name]) => name).sort()).toEqual([...components].sort());
    });
});
