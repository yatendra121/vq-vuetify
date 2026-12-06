import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { createVuetify } from "vuetify";
import { VSnackbarQueue } from "vuetify/components";
import { createPinia, setActivePinia, type Pinia } from "pinia";

import { useVqDefaults } from "../useVqDefaults";
import { VqSubmitBtn } from "../../components/form/VqSubmitBtn";
import { VqMessageQueue } from "../../components/feedback/VqMessageQueue";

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
        const resolve = (defaults: DefaultsOptions | undefined, fallback: Record<string, unknown>) => {
            let out: Record<string, unknown> = {};
            mount(
                defineComponent({
                    setup() {
                        const props = useVqDefaults("VqThing", fallback);
                        return () => {
                            out = props.value;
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
    });

    describe("VqSubmitBtn", () => {
        const btn = (defaults?: DefaultsOptions, props: Record<string, unknown> = {}) =>
            mount(VqSubmitBtn, { props, ...plugins(defaults) }).find(".v-btn").classes();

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

        it("keeps the app's defaults.VBtn", () => {
            expect(btn({ VBtn: { rounded: "xl" } })).toContain("rounded-xl");
        });
    });

    describe("VqMessageQueue", () => {
        const queue = (defaults?: DefaultsOptions, attrs: Record<string, unknown> = {}) =>
            mount(VqMessageQueue, { attrs, ...plugins(defaults) }).findComponent(VSnackbarQueue);

        it("uses the library's snackbar defaults", () => {
            expect(queue().props()).toMatchObject({ timeout: 2500, location: "top center" });
        });

        it("takes snackbar props from defaults.VqMessageQueue", () => {
            expect(queue({ VqMessageQueue: { timeout: 5000 } }).props("timeout")).toBe(5000);
        });

        it("forwards VSnackbarQueue props", () => {
            const q = queue(undefined, { location: "bottom end", color: "surface" });
            expect(q.props()).toMatchObject({ location: "bottom end", color: "surface" });
        });
    });
});
