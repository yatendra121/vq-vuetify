import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, type Plugin } from "vue";
import { createVuetify } from "vuetify";
import VqVuetify from "../..";
import { resetVqLocale, setVqLocale, useVqText, type VqLocale } from "../locale";

const english: VqLocale = {
    submit: "Submit",
    loadMore: "Load more",
    confirmTitle: "Confirmation",
    confirmDeleteDescription: "Are you sure you want to delete this record?",
    confirm: "Confirm",
    cancel: "Cancel",
    deleteTooltip: "Delete",
    submitErrorMessage: "Please check input values.",
    requestErrorMessage: "Something went wrong. Please try again.",
    retry: "Retry",
    close: "Close",
    next: "Next"
};
const keys = Object.keys(english) as (keyof VqLocale)[];

describe("VqLocale", () => {
    afterEach(() => {
        resetVqLocale();
    });

    /** An app of its own, with the strings its components get. */
    const mountApp = (vuetify = createVuetify(), ...more: (Plugin | [Plugin, unknown])[]) => {
        const Texts = defineComponent({
            setup() {
                const text = useVqText();
                return () =>
                    h(
                        "pre",
                        JSON.stringify(Object.fromEntries(keys.map((key) => [key, text(key)])))
                    );
            }
        });
        const wrapper = mount(Texts, { global: { plugins: [vuetify, ...(more as Plugin[])] } });
        return () => JSON.parse(wrapper.text()) as VqLocale;
    };

    it("is English, with Vuetify's own translation for the strings it has", () => {
        expect(mountApp()()).toEqual(english);
    });

    it("follows Vuetify's locale messages", () => {
        const vuetify = createVuetify({
            locale: { messages: { en: { infiniteScroll: { loadMore: "More please" } } } }
        });
        expect(mountApp(vuetify)().loadMore).toBe("More please");
    });

    // The way to add languages in Vuetify: the strings follow its `current` locale.
    it("translates a string that is a key of Vuetify's messages", async () => {
        const vuetify = createVuetify({
            locale: {
                messages: { en: { vq: { submit: "Save" } }, fr: { vq: { submit: "Enregistrer" } } }
            }
        });
        const texts = mountApp(vuetify, [VqVuetify, { locale: { submit: "$vuetify.vq.submit" } }]);
        expect(texts().submit).toBe("Save");
        vuetify.locale.current.value = "fr";
        await nextTick();
        expect(texts().submit).toBe("Enregistrer");
    });

    it("setVqLocale changes only the keys passed, in every mounted app", async () => {
        const apps = [mountApp(), mountApp()];
        setVqLocale({ submit: "Enviar", loadMore: "Cargar más" });
        await nextTick();
        for (const texts of apps) {
            expect(texts()).toEqual({ ...english, submit: "Enviar", loadMore: "Cargar más" });
        }
    });

    it("setVqLocale puts a key set to undefined back to its default", async () => {
        const texts = mountApp();
        setVqLocale({ submit: "Enviar", loadMore: "Cargar más", confirm: "Sí" });
        setVqLocale({ submit: undefined, loadMore: undefined });
        await nextTick();
        // Not an empty submit button.
        expect(texts()).toEqual({ ...english, confirm: "Sí" });
    });

    it("resetVqLocale restores every default", async () => {
        const texts = mountApp();
        setVqLocale(Object.fromEntries(keys.map((key) => [key, "X"])));
        await nextTick();
        expect(new Set(Object.values(texts()))).toEqual(new Set(["X"]));
        resetVqLocale();
        await nextTick();
        expect(texts()).toEqual(english);
    });

    describe("the plugin's locale option", () => {
        const spanish = { submit: "Enviar", close: "Cerrar" };

        // A server makes an app for each request: one's language must not reach another's.
        it("applies to its own app only", () => {
            const es = mountApp(undefined, [VqVuetify, { locale: spanish }]);
            const fr = mountApp(undefined, [VqVuetify, { locale: { submit: "Envoyer" } }]);
            expect(es()).toEqual({ ...english, ...spanish });
            expect(fr()).toEqual({ ...english, submit: "Envoyer" });
            expect(mountApp()()).toEqual(english);
        });

        it("yields to setVqLocale, which can change the language later", async () => {
            const texts = mountApp(undefined, [VqVuetify, { locale: spanish }]);
            setVqLocale({ submit: "Envoyer" });
            await nextTick();
            expect(texts()).toEqual({ ...english, ...spanish, submit: "Envoyer" });
            resetVqLocale();
            await nextTick();
            expect(texts()).toEqual({ ...english, ...spanish });
        });
    });
});
