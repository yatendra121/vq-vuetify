import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { createVuetify } from "vuetify";
import { resetVqLocale, setVqLocale, useVqLocale, useVqText, type VqLocale } from "../locale";

describe("VqLocale", () => {
    afterEach(() => {
        resetVqLocale();
    });

    it("starts with English defaults", () => {
        const locale = useVqLocale();
        expect(locale.submit).toBe("Submit");
        expect(locale.confirmTitle).toBe("Confirmation");
        // left to Vuetify's translations
        expect(locale.loadMore).toBeUndefined();
        expect(locale.cancel).toBeUndefined();
        expect(locale.close).toBeUndefined();
    });

    it("setVqLocale overrides only the keys passed", () => {
        setVqLocale({ submit: "Enviar", loadMore: "Cargar más" });
        const locale = useVqLocale();
        expect(locale.submit).toBe("Enviar");
        expect(locale.loadMore).toBe("Cargar más");
        // unchanged
        expect(locale.confirmTitle).toBe("Confirmation");
    });

    it("setVqLocale puts a key set to undefined back to its default", () => {
        setVqLocale({ submit: "Enviar", loadMore: "Cargar más" });
        setVqLocale({ submit: undefined, loadMore: undefined });
        const locale = useVqLocale();
        // Not an empty submit button.
        expect(locale.submit).toBe("Submit");
        // Back to Vuetify's translation.
        expect(locale.loadMore).toBeUndefined();
    });

    it("setVqLocale mutates the singleton observed by every caller", () => {
        const a = useVqLocale();
        const b = useVqLocale();
        setVqLocale({ cancel: "Annuler" });
        expect(a.cancel).toBe("Annuler");
        expect(b.cancel).toBe("Annuler");
    });

    it("resetVqLocale restores every default", () => {
        setVqLocale({
            submit: "X",
            loadMore: "Y",
            confirmTitle: "Z",
            confirmDeleteDescription: "Z",
            confirm: "Z",
            cancel: "Z",
            deleteTooltip: "Z",
            submitErrorMessage: "Z",
            close: "Z"
        });
        resetVqLocale();
        const locale = useVqLocale();
        expect(locale.submit).toBe("Submit");
        expect(locale.loadMore).toBeUndefined();
        expect(locale.confirmTitle).toBe("Confirmation");
        expect(locale.confirmDeleteDescription).toBe(
            "Are you sure you want to delete this record?"
        );
        expect(locale.confirm).toBe("Confirm");
        expect(locale.cancel).toBeUndefined();
        expect(locale.close).toBeUndefined();
        expect(locale.deleteTooltip).toBe("Delete");
        expect(locale.submitErrorMessage).toBe("Please check input values.");
    });

    describe("useVqText", () => {
        const read = (keys: (keyof VqLocale)[], vuetify = createVuetify()) => {
            let out: string[] = [];
            mount(
                defineComponent({
                    setup() {
                        const text = useVqText();
                        return () => {
                            out = keys.map(text);
                            return h("div");
                        };
                    }
                }),
                { global: { plugins: [vuetify] } }
            );
            return out;
        };

        it("falls back to Vuetify's translations", () => {
            expect(read(["loadMore", "cancel", "close", "submit"])).toEqual([
                "Load more",
                "Cancel",
                "Close",
                "Submit"
            ]);
        });

        it("follows the Vuetify locale messages", () => {
            const vuetify = createVuetify({
                locale: {
                    messages: {
                        en: { infiniteScroll: { loadMore: "More please" } }
                    }
                }
            });
            expect(read(["loadMore"], vuetify)).toEqual(["More please"]);
        });

        it("prefers strings set with setVqLocale", () => {
            setVqLocale({ loadMore: "Mehr", close: "Schließen" });
            expect(read(["loadMore", "close"])).toEqual(["Mehr", "Schließen"]);
        });
    });
});
