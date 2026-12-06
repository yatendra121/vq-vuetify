import { computed, defineComponent, PropType, toRef } from "vue";
import TinyEditor from "@tinymce/tinymce-vue";
import { useTheme } from "vuetify";
import { VLabel, VMessages } from "vuetify/components";
import { config, defaultPlugins, defaultToolbar } from "./config";
import { useVqField } from "../../composables/useVqField";
import type { ComponentInstance } from "../../types";

/**
 * TinyMCE options for `VqTextEditor`'s `init`. The common ones are typed; any other
 * TinyMCE option is accepted too.
 */
export interface VqTextEditorInit {
    /** Show the menu bar (`true`), hide it, or list its menus: `"file edit view"`. */
    menubar?: boolean | string;
    /** Toolbar buttons, e.g. `"undo redo | bold italic"`; `false` hides the toolbar. */
    toolbar?: boolean | string | string[];
    /** Plugins to load, e.g. `"lists link image"`. */
    plugins?: string | string[];
    /** Height of the editor; overrides the `height` prop. */
    height?: number | string;
    /** CSS applied inside the editable area. */
    content_style?: string;
    /** Stylesheet(s) for the editable area; overrides the dark/light default. */
    content_css?: boolean | string | string[];
    /** Show the status bar at the bottom. */
    statusbar?: boolean;
    /** Show the "Powered by TinyMCE" link. */
    branding?: boolean;
    /** Runs before the editor renders, with the TinyMCE editor instance. */
    setup?: (editor: any) => void;
    [option: string]: unknown;
}

/**
 * A TinyMCE rich-text editor bound to the form field `name`, showing its validation
 * error. Needs the TinyMCE script served at `baseUrl` + `filesPath`.
 */
export const VqTextEditor = defineComponent({
    name: "VqTextEditor",
    // Attrs go to the editor, not to the label and messages beside it.
    inheritAttrs: false,
    props: {
        /** Path of the field in the enclosing form's values, e.g. `description`. */
        name: {
            type: String,
            required: true
        },
        /** Label shown above the editor. */
        label: {
            type: String,
            default: ""
        },
        /** Placeholder shown while the editor is empty. */
        placeholder: {
            type: String,
            default: ""
        },
        /** Height of the editor in pixels. */
        height: {
            type: Number,
            default: 250
        },
        /** Use TinyMCE's dark skin and content styles. Defaults to the current Vuetify theme's. */
        isDark: {
            type: Boolean,
            default: undefined
        },
        /** Base URL `filesPath` is resolved against. Defaults to the one given to `setConfig`. */
        baseUrl: {
            type: String,
            default: () => config.baseUrl
        },
        /** Path of the TinyMCE script, relative to `baseUrl`. */
        filesPath: {
            type: String,
            default: "static/tinymce/tinymce.min.js"
        },
        /** Extra TinyMCE options, merged over the defaults. */
        init: {
            type: Object as PropType<VqTextEditorInit>,
            default: undefined
        }
    },
    setup(props, { attrs }) {
        const { errorMessage, value } = useVqField<string | undefined>(toRef(props, "name"));

        const updateModelValue = (val: string) => {
            value.value = val;
        };

        // TinyMCE reads its skin only when it starts, so a theme switch restarts it.
        const theme = useTheme();
        const dark = computed(() => props.isDark ?? theme.current.value.dark);

        const scriptSrc = computed(() =>
            props.baseUrl
                ? `${props.baseUrl.replace(/\/+$/, "")}/${props.filesPath.replace(/^\/+/, "")}`
                : props.filesPath
        );

        return () => (
            <>
                {props.label && <VLabel class="mb-1" text={props.label} />}
                <TinyEditor
                    key={dark.value ? "dark" : "light"}
                    model-value={value.value}
                    // tinymce-vue emits update:modelValue but leaves it out of its prop types.
                    {...{ "onUpdate:modelValue": updateModelValue }}
                    init={{
                        height: props.height,
                        menubar: true,
                        plugins: defaultPlugins,
                        toolbar: defaultToolbar,
                        placeholder: props.placeholder,
                        skin: dark.value ? "oxide-dark" : "oxide",
                        content_css: dark.value ? "dark" : "default",
                        ...props.init
                    }}
                    tinymce-script-src={scriptSrc.value}
                    {...attrs}
                ></TinyEditor>
                {errorMessage.value && (
                    <VMessages
                        class="px-4 pt-1"
                        active
                        color="error"
                        {...{ role: "alert" }}
                        messages={errorMessage.value}
                    />
                )}
            </>
        );
    }
});

/** The instance a template ref to `VqTextEditor` holds. */
export type VqTextEditor = ComponentInstance<typeof VqTextEditor>;
