import * as components from "./components";
import { createVqPlugin } from "./plugin";

// Components, all registered by the plugin
export * from "./components";
// Exported but not registered: apps register their own global VqDatatableItemAction,
// which the plugin would otherwise replace.
export { VqDatatableItemAction } from "./components/list/VqDatatableItemAction";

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
export type { VqDataTableComponent } from "./components/list/VqDataTable";
export type { VqListComponent, VqListSlotProps } from "./components/list/VqList";
export type { VqFormOption, VqFormWrapper, UseVqFormReturn } from "./components/form/useVqForm";

export default createVqPlugin(components);
