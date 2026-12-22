import { reactive } from "vue";

export const config = reactive({
    /** The app's own origin by default, so the script loads from `/static/tinymce/...`. */
    baseUrl: "/"
});

export const defaultScriptSrc = () =>
    `${config.baseUrl.replace(/\/+$/, "")}/static/tinymce/tinymce.min.js`;

/**
 * Sets the origin or folder that has `static/tinymce/tinymce.min.js`.
 *
 * @deprecated Set the script's URL in Vuetify's `defaults`:
 * `VqTextEditor: { tinymceScriptSrc: "/tinymce/tinymce.min.js" }`.
 */
export const setConfig = (obj: { baseUrl: string }) => {
    if (obj.baseUrl) config.baseUrl = obj.baseUrl;
};

// Free TinyMCE 7 plugins loaded by default. Override with `init.plugins`.
// Plugin list: https://www.tiny.cloud/docs/tinymce/latest/plugins/
export const defaultPlugins =
    "preview importcss searchreplace autolink autosave save directionality visualblocks visualchars fullscreen image link media codesample table charmap pagebreak nonbreaking anchor insertdatetime advlist lists wordcount help quickbars emoticons";

// Only buttons the default (free) plugins provide. Override with `init.toolbar`.
// Button list: https://www.tiny.cloud/docs/tinymce/latest/available-toolbar-buttons/
export const defaultToolbar =
    "undo redo | bold italic underline strikethrough | fontfamily fontsize blocks | alignleft aligncenter alignright alignjustify | outdent indent | numlist bullist | forecolor backcolor removeformat | pagebreak | charmap emoticons | fullscreen preview save | image media link anchor codesample | ltr rtl";
