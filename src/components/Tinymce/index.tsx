import { computed, defineComponent, PropType, toRef } from "vue";
import TinyEditor from "@tinymce/tinymce-vue";
import plugins from "./plugins";
import toolbar from "./toolbar";
import { config } from "./config";
import { useVqField } from "../../composables/field";
import type { ComponentInstance } from "../../types/component";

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
    props: {
        /** Path of the field in the enclosing form's values, e.g. `description`. */
        name: {
            type: String,
            required: true
        },
        /** Label shown above the editor. */
        label: {
            type: String,
            default: () => ""
        },
        /** Placeholder shown while the editor is empty. */
        placeholder: {
            type: String,
            default: () => ""
        },
        /** Height of the editor in pixels. */
        height: {
            type: Number,
            default: () => 250
        },
        /** Use TinyMCE's dark skin and content styles. */
        isDark: {
            type: Boolean,
            default: () => false
        },
        /** Base URL `filesPath` is resolved against. Defaults to the one given to `setConfig`. */
        baseUrl: {
            type: String,
            default: () => config.baseUrl
        },
        /** Path of the TinyMCE script, relative to `baseUrl`. */
        filesPath: {
            type: String,
            default: () => "static/tinymce/tinymce.min.js"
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

        const scriptSrc = computed(() =>
            props.baseUrl
                ? `${props.baseUrl.replace(/\/+$/, "")}/${props.filesPath.replace(/^\/+/, "")}`
                : props.filesPath
        );

        return () => (
            <>
                {/* @ts-ignore */}
                {props.label && <label style="display:block;margin-bottom:4px">{props.label}</label>}
                <TinyEditor
                    model-value={value.value}
                    /* @ts-ignore */
                    onUpdate:modelValue={updateModelValue}
                    init={{
                        height: props.height,
                        menubar: true,
                        plugins,
                        toolbar,
                        placeholder: props.placeholder,
                        skin: props.isDark ? "oxide-dark" : "oxide",
                        content_css: props.isDark ? "dark" : "default",
                        ...props.init
                    }}
                    tinymce-script-src={scriptSrc.value}
                    {...attrs}
                ></TinyEditor>
                {errorMessage.value && (
                    /* @ts-ignore */
                    <p role="alert" style="color:rgb(var(--v-theme-error));padding:4px 0px 0px 10px;font-size:12px">
                        {errorMessage.value}
                    </p>
                )}
            </>
        );
    }
});

/** The instance a template ref to `VqTextEditor` holds. */
export type VqTextEditor = ComponentInstance<typeof VqTextEditor>;
