import { computed, defineComponent, mergeProps, type HTMLAttributes, type PropType } from "vue";
import TinyEditor from "@tinymce/tinymce-vue";
import { useTheme } from "vuetify";
import { VInput, VLabel } from "vuetify/components";
import { defaultPlugins, defaultScriptSrc, defaultToolbar } from "./config";
import {
    splitInputAttrs,
    useVqField,
    vqFieldEmits,
    vqFieldProps,
    type VqInputProps
} from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { OwnComponent, TemplateComponent } from "../../types";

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
    /** TinyMCE's licence: `"gpl"` to accept its open-source one, or your commercial key. */
    license_key?: string;
    /** Runs before the editor renders, with the TinyMCE editor instance. */
    setup?: (editor: any) => void;
    [option: string]: unknown;
}

const textEditorProps = {
    /** The editor's HTML, for `v-model`; kept in step with the form's value at `name`. */
    modelValue: {
        type: String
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
    /** Height of the editor: a number of pixels, or a CSS length such as `"50vh"`. */
    height: {
        type: [Number, String] as PropType<number | string>,
        default: 250
    },
    /** Use TinyMCE's dark skin and content styles. Defaults to the current Vuetify theme's. */
    isDark: {
        type: Boolean,
        default: undefined
    },
    /**
     * URL of the TinyMCE script, as on TinyMCE's own Vue component. For every editor, set it
     * in Vuetify's `defaults`: `VqTextEditor: { tinymceScriptSrc: "..." }`.
     */
    tinymceScriptSrc: {
        type: String,
        default: defaultScriptSrc
    },
    /** Extra TinyMCE options, merged over the defaults. */
    init: {
        type: Object as PropType<VqTextEditorInit>,
        default: undefined
    }
};

interface TextEditorEvents {
    /** The editor's HTML changed, from typing or from the form. */
    "onUpdate:modelValue"?: (value: string) => any;
}

const VqTextEditorImpl = defineComponent({
    name: "VqTextEditor",
    // Attrs go to the editor, not to the label and VInput around it.
    inheritAttrs: false,
    props: { ...vqFieldProps, ...textEditorProps },
    emits: vqFieldEmits,
    setup(ownProps, { attrs }) {
        const { props, defaults } = useVqDefaults(ownProps);
        const field = useVqField<string | undefined>(props, attrs, {
            label: () => props.label || undefined
        });

        // TinyMCE reads its skin only when it starts, so a theme switch restarts it.
        const theme = useTheme();
        const dark = computed(() => props.isDark ?? theme.current.value.dark);

        // VInput gives the editor the messages area, error colour and VForm's disabled and
        // readonly state that Vuetify's own fields have.
        return () => {
            const messages = field.errorMessages();
            const split = splitInputAttrs(mergeProps(defaults.value, field.inputAttrs()));
            // On the root, as on Vuetify's fields: TinyMCE hides the element it gets.
            const { class: className, style, ...editorAttrs } = split.rest as HTMLAttributes;
            return (
                <VInput
                    class={className}
                    style={style}
                    errorMessages={messages}
                    focused={field.focused.value}
                    {...split.input}
                    v-slots={{
                        default: ({ isDisabled, isReadonly }) => (
                            <div class="flex-grow-1">
                                {props.label && (
                                    <VLabel
                                        class={["mb-1", messages.length > 0 && "text-error"]}
                                        text={props.label}
                                    />
                                )}
                                <TinyEditor
                                    key={dark.value ? "dark" : "light"}
                                    // tinymce-vue ignores a value that isn't a string, so a
                                    // reset to no value would keep the old content.
                                    model-value={field.value.value ?? ""}
                                    disabled={isDisabled.value}
                                    readonly={isReadonly.value}
                                    // tinymce-vue emits these but leaves them out of its prop types.
                                    {...{
                                        "onUpdate:modelValue": field.update,
                                        onFocus: () => field.onFocused(true),
                                        onBlur: () => field.onFocused(false)
                                    }}
                                    init={{
                                        // TinyMCE ignores a number given as a string.
                                        height: Number(props.height) || props.height,
                                        menubar: true,
                                        plugins: defaultPlugins,
                                        toolbar: defaultToolbar,
                                        placeholder: props.placeholder,
                                        skin: dark.value ? "oxide-dark" : "oxide",
                                        content_css: dark.value ? "dark" : "default",
                                        // The editable area is an iframe, which the label above
                                        // can't name; screen readers read this title instead.
                                        ...(props.label ? { iframe_aria_text: props.label } : {}),
                                        ...props.init
                                    }}
                                    // tinymce-vue replaces the one in `init` with this prop.
                                    license-key={props.init?.license_key}
                                    tinymce-script-src={props.tinymceScriptSrc}
                                    {...editorAttrs}
                                ></TinyEditor>
                            </div>
                        )
                    }}
                />
            );
        };
    }
}) as OwnComponent<
    Omit<typeof vqFieldProps, "modelValue"> & typeof textEditorProps,
    TextEditorEvents
>;

/**
 * A TinyMCE rich-text editor bound to the form field `name`, showing its validation
 * error. Needs the TinyMCE script served at `tinymce-script-src`.
 * Also takes the message props of the other Vq* fields (`hint`, `hide-details`, ...),
 * `disabled` and `readonly`.
 */
export const VqTextEditor = VqTextEditorImpl as typeof VqTextEditorImpl &
    TemplateComponent<VqInputProps>;
/** The instance a template ref to `VqTextEditor` holds. */
export type VqTextEditor = InstanceType<typeof VqTextEditor>;
