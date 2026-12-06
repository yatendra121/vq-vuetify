import { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
import { createVqPlugin } from "./plugin";

// Components that need an optional dependency, kept out of the main entry.
export { VqTextEditor } from "./integrations/tinymce/VqTextEditor";
export type { VqTextEditorInit } from "./integrations/tinymce/VqTextEditor";
export { setConfig } from "./integrations/tinymce/config";

export default createVqPlugin({ VqTextEditor });
