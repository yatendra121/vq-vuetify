import { createPinia } from "pinia";
import * as components from "./components";
import { createVqPlugin } from "./plugin";
import { provideVqLocale, type VqLocale } from "./config/locale";

// Components, all registered by the plugin
export * from "./components";
// The old name of VqDataTableItemAction, exported but not registered: apps register their
// own global VqDatatableItemAction, which the plugin would otherwise replace.
export { VqDatatableItemAction } from "./components/list/VqDataTableItemAction";

// Typed component helpers
export { useVqForm } from "./components/form/useVqForm";
export { useVqList } from "./components/list/VqList";
export { useVqDataTable } from "./components/list/VqDataTable";
export { collectVqHeaders } from "./components/list/VqSerialNo";

// Composables
export * from "./composables";

// Locale
export { setVqLocale, resetVqLocale } from "./config/locale";

// Types
export type { HttpMethod } from "./types";
export type { VqLocale } from "./config/locale";
export type { VqPluginOptions };
export type { VqDataTableComponent } from "./components/list/VqDataTable";
export type { VqListComponent, VqListSlotProps } from "./components/list/VqList";
export type { VqListLoadStatus } from "./composables/context";
export type { VqLoadErrorSlotProps } from "./components/loadError";
export type { VqFormOption, VqFormWrapper, UseVqFormReturn } from "./components/form/useVqForm";
export type { VqFormExposed, VqFormSlotProps } from "./composables/useFormSubmit";
export type { VqFieldRule, VqValidateOn } from "./composables/useVqField";

/** Options of `app.use(VqVuetify, options)`. */
interface VqPluginOptions {
    /** Locale strings of this app. `setVqLocale` wins over them, to change one later. */
    locale?: Partial<VqLocale>;
}

/**
 * Registers every Vq* component globally. Installs Pinia too when the app has none yet,
 * so `app.use(createPinia())` is only needed for the app's own stores.
 *
 * @example
 * app.use(createVuetify()).use(VqVuetify, { locale: { submit: "Save" } });
 */
export default createVqPlugin<VqPluginOptions>(components, (app, options) => {
    if (!app.config.globalProperties.$pinia) app.use(createPinia());
    if (options?.locale) provideVqLocale(app, options.locale);
});
