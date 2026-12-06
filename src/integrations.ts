import { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
import { createVqPlugin } from "./plugin";
import { setConfig } from "./integrations/tinymce/config";

// Components that need an optional dependency, kept out of the main entry.
export { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
export type { VqTextEditorInit } from "./integrations/tinymce/VqTextEditor";
export { setConfig } from "./integrations/tinymce/config";

/** Options of `app.use(VqIntegrations, options)`. */
export interface VqIntegrationsOptions {
    /** Base URL TinyMCE is loaded from, as `setConfig` takes it. */
    baseUrl?: string;
}

/**
 * Registers `VqTextEditor` globally.
 *
 * @example
 * app.use(VqIntegrations, { baseUrl: "/tinymce" });
 */
export default createVqPlugin<VqIntegrationsOptions>({ VqTextEditor }, (_app, options) => {
    if (options?.baseUrl) setConfig({ baseUrl: options.baseUrl });
});
