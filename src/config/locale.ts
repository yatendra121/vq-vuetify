import { inject, reactive, type App, type InjectionKey } from "vue";
import { useLocale } from "vuetify";

/**
 * Strings the library renders for built-in UI bits. Override at app startup
 * with `setVqLocale({...})` to translate or rephrase any of them.
 *
 * The optional ones default to Vuetify's own translation, so they follow the locale
 * set in `createVuetify({ locale })` until overridden here.
 */
export interface VqLocale {
    /** Default text on `<VqSubmitBtn>` when no slot/prop is provided. */
    submit: string;
    /** Text on the list's load-more button. Defaults to Vuetify's `$vuetify.infiniteScroll.loadMore`. */
    loadMore?: string;
    /** Default title of the `<VqDataTableItemAction>` confirm dialog. */
    confirmTitle: string;
    /** Default body text of the `<VqDataTableItemAction>` confirm dialog. */
    confirmDeleteDescription: string;
    /** "Confirm" button text in the action dialog. */
    confirm: string;
    /** "Cancel" button text in the action dialog. Defaults to Vuetify's `$vuetify.confirmEdit.cancel`. */
    cancel?: string;
    /** Tooltip and accessible label of the `<VqDataTableItemAction>` button. */
    deleteTooltip: string;
    /** Snackbar message when the row action's request is rejected with an error body that has no message. */
    submitErrorMessage: string;
    /**
     * Snackbar message when the row action's request fails without an error body, such as a
     * network error. Also shown by `<VqDataTable>` and `<VqList>` when a page fails to load.
     */
    requestErrorMessage: string;
    /** Button that loads again after `<VqDataTable>` or `<VqList>` failed to load a page. */
    retry: string;
    /** Action on the last snackbar in `<VqMessageQueue>`. Defaults to Vuetify's `$vuetify.close`. */
    close?: string;
    /** Action on a snackbar with more queued behind it; rendered as `Next (2)`. */
    next: string;
}

const defaults: Partial<VqLocale> = {
    submit: "Submit",
    confirmTitle: "Confirmation",
    confirmDeleteDescription: "Are you sure you want to delete this record?",
    confirm: "Confirm",
    deleteTooltip: "Delete",
    submitErrorMessage: "Please check input values.",
    requestErrorMessage: "Something went wrong. Please try again.",
    retry: "Retry",
    next: "Next"
};

// Strings Vuetify already translates.
const vuetifyKeys: Partial<Record<keyof VqLocale, string>> = {
    loadMore: "$vuetify.infiniteScroll.loadMore",
    cancel: "$vuetify.confirmEdit.cancel",
    close: "$vuetify.close"
};

// What `setVqLocale` set, for every app on the page.
const overrides = /* @__PURE__ */ reactive<Partial<VqLocale>>({});
const AppLocaleKey: InjectionKey<Partial<VqLocale>> = /* @__PURE__ */ Symbol("vq-locale");

/**
 * Override one or more locale strings. Reactively flows through every
 * mounted Vq* component (text recomputes when called). A key set to `undefined` goes back
 * to its default.
 *
 * It applies to every app that runs this code. On a server, where each request has an app
 * of its own, use the plugin's `locale` option, which applies to that app only.
 */
export const setVqLocale = (locale: Partial<VqLocale>) => {
    Object.assign(overrides, locale);
};

/** Takes back every string set with `setVqLocale`. */
export const resetVqLocale = () => {
    for (const key of Object.keys(overrides)) delete overrides[key as keyof VqLocale];
};

/** Internal — the strings of one app, from the plugin's `locale` option. */
export const provideVqLocale = (app: App, locale: Partial<VqLocale>) => {
    app.provide(AppLocaleKey, locale);
};

/**
 * Internal — returns `text(key)`: the string set with `setVqLocale`, else the app's own,
 * else Vuetify's translation for the keys it has, else the English default. Call in setup;
 * `text` itself is reactive in render.
 */
export const useVqText = () => {
    const { t } = useLocale();
    const appLocale = inject(AppLocaleKey, {});
    return (key: keyof VqLocale): string => {
        const vuetifyKey = vuetifyKeys[key];
        return (
            overrides[key] ??
            appLocale[key] ??
            (vuetifyKey ? t(vuetifyKey) : (defaults[key] as string))
        );
    };
};
