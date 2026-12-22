import type { App } from "vue";
import { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
import { setConfig } from "./integrations/tinymce/config";

// Components that need an optional dependency, kept out of the main entry.
export { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
export type { VqTextEditorInit } from "./integrations/tinymce/VqTextEditor";
export { setConfig } from "./integrations/tinymce/config";

/** Options of `app.use(VqIntegrations, options)`. */
export interface VqIntegrationsOptions {
    /**
     * The origin or folder that has `static/tinymce/tinymce.min.js`.
     *
     * @deprecated Set the script's URL in Vuetify's `defaults`:
     * `VqTextEditor: { tinymceScriptSrc: "/tinymce/tinymce.min.js" }`.
     */
    baseUrl?: string;
}

/**
 * Registers `VqTextEditor` globally.
 *
 * @example
 * app.use(VqIntegrations);
 */
export default {
    install(app: App, options?: VqIntegrationsOptions) {
        app.component("VqTextEditor", VqTextEditor);
        if (options?.baseUrl) setConfig({ baseUrl: options.baseUrl });
    }
};
