import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, resolveComponent, type Component } from "vue";
import { createVuetify } from "vuetify";
import { VSnackbarQueue } from "vuetify/components";
import { createPinia, setActivePinia, type Pinia } from "pinia";

import { useVqDefaults } from "../useVqDefaults";
import { VqSubmitBtn } from "../../components/form/VqSubmitBtn";
import { VqMessageQueue } from "../../components/feedback/VqMessageQueue";
import { VqTextField } from "../../components/fields/VqTextField";
import { VqDataTableItemAction } from "../../components/list/VqDataTableItemAction";
import { VqListLoadMoreBtn } from "../../components/list/VqListLoadMoreBtn";

type DefaultsOptions = NonNullable<NonNullable<Parameters<typeof createVuetify>[0]>["defaults"]>;

// Vq components take their look from createVuetify({ defaults }) like Vuetify's own.
describe("Vuetify defaults", () => {
    let pinia: Pinia;
    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
    });
    const plugins = (defaults?: DefaultsOptions) => ({
        global: { plugins: [createVuetify({ defaults }), pinia] }
    });

    describe("useVqDefaults", () => {
        const resolve = (
            defaults: DefaultsOptions | undefined,
            fallback: Record<string, unknown>
        ) => {
            let out: Record<string, unknown> = {};
            mount(
                defineComponent({
                    name: "VqThing",
                    setup() {
                        const { defaults: resolved } = useVqDefaults({}, fallback);
                        return () => {
                            out = resolved.value;
                            return h("div");
                        };
                    }
                }),
                plugins(defaults)
            );
            return out;
        };

        it("uses the library values when nothing is configured", () => {
            expect(resolve(undefined, { color: "primary", variant: undefined })).toEqual({
                color: "primary"
            });
        });

        it("prefers defaults[name], then defaults.global", () => {
            expect(
                resolve(
                    { global: { color: "info", variant: "flat" }, VqThing: { color: "secondary" } },
                    { color: "primary", variant: undefined, size: "small" }
                )
            ).toEqual({ color: "secondary", variant: "flat", size: "small" });
        });

        it("passes on every prop of defaults[name], but not nested component defaults", () => {
            expect(
                resolve({ VqThing: { block: true, class: "x", VBtn: { size: "large" } } }, {})
            ).toEqual({ block: true, class: "x" });
        });
    });

    describe("VqSubmitBtn", () => {
        const btn = (defaults?: DefaultsOptions, props: Record<string, unknown> = {}) =>
            mount(VqSubmitBtn, { props, ...plugins(defaults) })
                .find(".v-btn")
                .classes();

        it("is primary by default", () => {
            expect(btn()).toContain("bg-primary");
        });

        it("takes its color from defaults.VqSubmitBtn", () => {
            expect(btn({ VqSubmitBtn: { color: "secondary" } })).toContain("bg-secondary");
        });

        it("lets a prop win over the defaults", () => {
            expect(btn({ VqSubmitBtn: { color: "secondary" } }, { color: "error" })).toContain(
                "bg-error"
            );
        });

        it("takes any VBtn prop and class from defaults.VqSubmitBtn", () => {
            expect(btn({ VqSubmitBtn: { size: "large", class: "app-submit" } })).toEqual(
                expect.arrayContaining(["v-btn--size-large", "app-submit"])
            );
        });

        it("applies nested defaults.VqSubmitBtn.VBtn to its button", () => {
            expect(btn({ VqSubmitBtn: { VBtn: { rounded: "xl" } } })).toContain("rounded-xl");
        });

        it("keeps the app's defaults.VBtn", () => {
            expect(btn({ VBtn: { rounded: "xl" } })).toContain("rounded-xl");
        });
    });

    // Each is `primary` only when the app sets no colour for its buttons.
    describe.each([
        ["VqSubmitBtn", VqSubmitBtn, {}, "bg"],
        ["VqListLoadMoreBtn", VqListLoadMoreBtn, {}, "bg"],
        ["VqDataTableItemAction", VqDataTableItemAction, { action: "users", itemId: 1 }, "text"]
    ])("the color of %s", (name, component: Component, props, prefix) => {
        const classes = (defaults: DefaultsOptions, attrs: Record<string, unknown> = {}) =>
            mount(component, { props: { ...props, ...attrs }, ...plugins(defaults) })
                .find(".v-btn")
                .classes();

        it.each<[string, DefaultsOptions, Record<string, unknown>, string]>([
            ["the library", {}, {}, "primary"],
            ["defaults.global", { global: { color: "info" } }, {}, "info"],
            ["defaults.VBtn", { global: { color: "info" }, VBtn: { color: "error" } }, {}, "error"],
            [
                "its own defaults",
                { VBtn: { color: "error" }, [name]: { color: "success" } },
                {},
                "success"
            ],
            ["the attr", { VBtn: { color: "error" } }, { color: "warning" }, "warning"]
        ])("comes from %s", (_from, defaults, attrs, color) => {
            expect(classes(defaults, attrs)).toContain(`${prefix}-${color}`);
        });
    });

    it("VqListLoadMoreBtn takes its text from the defaults, as VqSubmitBtn does", () => {
        const text = (component: Component, name: string) =>
            mount(component, plugins({ [name]: { text: "Mine" } })).text();
        expect(text(VqSubmitBtn, "VqSubmitBtn")).toBe("Mine");
        expect(text(VqListLoadMoreBtn, "VqListLoadMoreBtn")).toBe("Mine");
    });

    // Vuetify's `aliases` give a component a second name with defaults of its own.
    it("a Vq component in Vuetify's aliases takes the defaults of its alias", () => {
        const vuetify = createVuetify({
            aliases: { SearchField: VqTextField },
            defaults: {
                SearchField: { variant: "solo", label: "Search" },
                VqTextField: { variant: "outlined" }
            }
        });
        const wrapper = mount(
            { render: () => h(resolveComponent("SearchField"), { name: "q" }) },
            { global: { plugins: [vuetify, pinia] } }
        );
        expect(wrapper.find(".v-field").classes()).toContain("v-field--variant-solo");
        expect(wrapper.find(".v-label").text()).toBe("Search");
    });

    describe("fields", () => {
        const field = (defaults?: DefaultsOptions, attrs: Record<string, unknown> = {}) =>
            mount(VqTextField, { props: { name: "a" }, attrs, ...plugins(defaults) })
                .find(".v-field")
                .classes();

        it("take their props from defaults[name]", () => {
            expect(field({ VqTextField: { variant: "outlined" } })).toContain(
                "v-field--variant-outlined"
            );
        });

        it("let a prop win over the defaults", () => {
            expect(field({ VqTextField: { variant: "outlined" } }, { variant: "solo" })).toContain(
                "v-field--variant-solo"
            );
        });
    });

    describe("VqMessageQueue", () => {
        const queue = (defaults?: DefaultsOptions, attrs: Record<string, unknown> = {}) =>
            mount(VqMessageQueue, { attrs, ...plugins(defaults) }).findComponent(VSnackbarQueue);

        it("uses the library's snackbar defaults", () => {
            // Vuetify's own 5s timeout: long enough to read a message.
            expect(queue().props()).toMatchObject({ timeout: 5000, location: "top center" });
        });

        it("takes snackbar props from defaults.VqMessageQueue", () => {
            expect(queue({ VqMessageQueue: { timeout: 8000 } }).props("timeout")).toBe(8000);
        });

        it("forwards VSnackbarQueue props", () => {
            const q = queue(undefined, { location: "bottom end", color: "surface" });
            expect(q.props()).toMatchObject({ location: "bottom end", color: "surface" });
        });

        // Like VDialog's defaults for the row action's dialog.
        it("takes snackbar props from defaults.VSnackbarQueue, over the library's", () => {
            const VSnackbarQueue = { location: "bottom", transition: "fade", closable: false };
            expect(queue({ VSnackbarQueue }).props()).toMatchObject(VSnackbarQueue);
            expect(
                queue({ VSnackbarQueue, VqMessageQueue: { location: "top end" } }).props("location")
            ).toBe("top end");
        });
    });
});
