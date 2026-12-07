import { reactive } from "vue";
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

const defaults: VqLocale = {
    submit: "Submit",
    loadMore: undefined,
    confirmTitle: "Confirmation",
    confirmDeleteDescription: "Are you sure you want to delete this record?",
    confirm: "Confirm",
    cancel: undefined,
    deleteTooltip: "Delete",
    submitErrorMessage: "Please check input values.",
    requestErrorMessage: "Something went wrong. Please try again.",
    retry: "Retry",
    close: undefined,
    next: "Next"
};

const locale = /* @__PURE__ */ reactive<VqLocale>({ ...defaults });

/**
 * Override one or more locale strings. Reactively flows through every
 * mounted Vq* component (text recomputes when called). A key set to `undefined` goes back
 * to its default.
 */
export const setVqLocale = (overrides: Partial<VqLocale>) => {
    for (const [key, value] of Object.entries(overrides) as [keyof VqLocale, unknown][]) {
        // `undefined` would leave a required string, such as the submit button's, empty.
        (locale as Record<string, unknown>)[key] = value ?? defaults[key];
    }
};

/** Restore the bundled English defaults. */
export const resetVqLocale = () => {
    Object.assign(locale, defaults);
};

/** Internal — components read locale via this. */
export const useVqLocale = () => locale;

// Strings Vuetify already translates, used until the app sets its own.
const vuetifyKeys = {
    loadMore: "$vuetify.infiniteScroll.loadMore",
    cancel: "$vuetify.confirmEdit.cancel",
    close: "$vuetify.close"
} as const;

/**
 * Internal — returns `text(key)`: the string set with `setVqLocale`, else Vuetify's
 * translation for the keys it has. Call in setup; `text` itself is reactive in render.
 */
export const useVqText = () => {
    const { t } = useLocale();
    return (key: keyof VqLocale): string => {
        const own = locale[key];
        if (own !== undefined) return own;
        return key in vuetifyKeys ? t(vuetifyKeys[key as keyof typeof vuetifyKeys]) : "";
    };
};
