import type { App } from "vue";
import { VqTextEditor } from "./integrations/tinymce/VqTextEditor";

// Components that need an optional dependency, kept out of the main entry.
export { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
export type { VqTextEditorInit } from "./integrations/tinymce/VqTextEditor";

/**
 * Registers `VqTextEditor` globally.
 *
 * @example
 * app.use(VqIntegrations);
 */
export default {
    install(app: App) {
        app.component("VqTextEditor", VqTextEditor);
    }
};
