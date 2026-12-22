import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createVuetify } from "vuetify";

// The real TinyMCE editor lazy-loads a remote script and a full DOM editor,
// which can't run under jsdom. Stub it with a minimal model-value <-> input
// bridge so we can verify VqTextEditor's vee-validate wiring in isolation.
vi.mock("@tinymce/tinymce-vue", () => ({
    default: defineComponent({
        name: "TinyEditorStub",
        props: {
            modelValue: { type: String, default: "" },
            disabled: Boolean,
            readonly: Boolean,
            licenseKey: String
        },
        emits: ["update:modelValue"],
        setup(props, { emit }) {
            return () =>
                h("textarea", {
                    class: "tiny-stub",
                    value: props.modelValue,
                    onInput: (e: Event) =>
                        emit("update:modelValue", (e.target as HTMLTextAreaElement).value)
                });
        }
    })
}));

import { VqTextEditor } from "../VqTextEditor";
import { config, setConfig } from "../config";
import { VqForm } from "../../../components/form/VqForm";
import { createPinia } from "pinia";

describe("VqTextEditor", () => {
    const vuetify = createVuetify();
    const global = { plugins: [vuetify] };
    const mountEditor = (props: Record<string, unknown> = {}) =>
        mount(VqTextEditor, { props: { name: "body", ...props }, global });
    /** The options TinyMCE gets. */
    const initOf = (wrapper: VueWrapper) =>
        wrapper.findComponent({ name: "TinyEditorStub" }).vm.$.vnode.props?.init;

    it("follows the form's disabled and readonly, as Vuetify's fields do", async () => {
        const wrapper = mount(VqForm, {
            props: { id: "f", action: "x", disabled: true },
            slots: { default: () => h(VqTextEditor, { name: "body" }) },
            global: { plugins: [vuetify, createPinia()] }
        });
        const editor = () => wrapper.findComponent({ name: "TinyEditorStub" });
        expect(editor().props()).toMatchObject({ disabled: true, readonly: false });
        await wrapper.setProps({ disabled: false, readonly: true });
        expect(editor().props()).toMatchObject({ disabled: false, readonly: true });
    });

    // On the editor they would style the textarea that TinyMCE hides.
    it("puts class and style on its root, as Vuetify's fields do", () => {
        const wrapper = mountEditor({ class: "mb-4", style: "max-width: 600px" });
        expect(wrapper.classes()).toEqual(expect.arrayContaining(["v-input", "mb-4"]));
        expect(wrapper.attributes("style")).toContain("max-width: 600px");
        expect(wrapper.find("textarea.tiny-stub").classes()).toEqual(["tiny-stub"]);
    });

    it("shows its error like the other fields: red label, message row", async () => {
        const wrapper = mountEditor({ label: "Body", errorMessages: ["Too short"] });
        expect(wrapper.find(".v-input").classes()).toContain("v-input--error");
        expect(wrapper.find(".v-label").classes()).toContain("text-error");
        expect(wrapper.find(".v-input__details").text()).toContain("Too short");
        await wrapper.setProps({ errorMessages: [] });
        expect(wrapper.find(".v-label").classes()).not.toContain("text-error");
    });

    it("is named by its label in the schema's messages, else by its name", async () => {
        const required = (value: unknown, { field }: { field: string }) =>
            !!value || `${field} is required`;
        const wrapper = mount(VqForm, {
            props: { action: "x", validationSchema: { body: required, note: required } },
            slots: {
                default: () => [
                    h(VqTextEditor, { name: "body", label: "Article" }),
                    h(VqTextEditor, { name: "note" })
                ]
            },
            global: { plugins: [vuetify, createPinia()] }
        });
        await wrapper.find("form").trigger("submit");
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
        expect(wrapper.findAll(".v-messages").map((message) => message.text())).toEqual([
            "Article is required",
            "note is required"
        ]);
    });

    it("passes an empty string once the form resets, so the editor clears its content", async () => {
        const wrapper = mount(VqForm, {
            props: { id: "f", action: "x" },
            slots: { default: () => h(VqTextEditor, { name: "body" }) },
            global: { plugins: [vuetify, createPinia()] }
        });
        // The value as given: the stub's own default would hide an undefined one, and
        // tinymce-vue leaves its content as it is for anything but a string.
        const given = () =>
            wrapper.findComponent({ name: "TinyEditorStub" }).vm.$.vnode.props?.["model-value"];
        expect(given()).toBe("");

        await wrapper.find("textarea.tiny-stub").setValue("<p>Hello</p>");
        expect(given()).toBe("<p>Hello</p>");

        (wrapper.vm as unknown as VqForm).reset();
        await flushPromises();
        expect(given()).toBe("");
    });

    it("mounts and renders the (stubbed) editor", () => {
        const wrapper = mountEditor();
        expect(wrapper.find(".tiny-stub").exists()).toBe(true);
    });

    it("mirrors editor input into the bound vee-validate field value", async () => {
        const wrapper = mountEditor();

        await wrapper.find("textarea").setValue("<p>hello</p>");

        // value.value flows back down as model-value -> the stub's textarea value
        expect(wrapper.find("textarea").element.value).toBe("<p>hello</p>");
    });

    it("loads the script from the app's own origin by default", () => {
        expect(mountEditor().find("textarea").attributes("tinymce-script-src")).toBe(
            "/static/tinymce/tinymce.min.js"
        );
    });

    it("loads the script from tinymce-script-src, as TinyMCE's own component", () => {
        const url = "https://cdn.example.com/7.9.1/tinymce.min.js";
        const editor = mountEditor({ tinymceScriptSrc: url }).find("textarea");
        expect(editor.attributes("tinymce-script-src")).toBe(url);
    });

    it("still takes the folder of the script from setConfig", () => {
        const before = config.baseUrl;
        setConfig({ baseUrl: "https://app.example.com/" });
        expect(mountEditor().find("textarea").attributes("tinymce-script-src")).toBe(
            "https://app.example.com/static/tinymce/tinymce.min.js"
        );
        config.baseUrl = before;
    });

    it("names the editable area with its label, as the label can't name an iframe", () => {
        const init = (props: Record<string, unknown>) => initOf(mountEditor(props));
        expect(init({ label: "Body" })).toMatchObject({ iframe_aria_text: "Body" });
        expect(init({})).not.toHaveProperty("iframe_aria_text");
        // The app's own init wins.
        expect(init({ label: "Body", init: { iframe_aria_text: "Message" } })).toMatchObject({
            iframe_aria_text: "Message"
        });
    });

    it("takes the message props of the other fields", async () => {
        const wrapper = mountEditor({ hint: "Shown on the profile", disabled: true });
        const editor = wrapper.findComponent({ name: "TinyEditorStub" });
        expect(editor.props("disabled")).toBe(true);
        expect(editor.attributes()).not.toHaveProperty("hint");
        expect(wrapper.text()).not.toContain("Shown on the profile");
        editor.vm.$emit("focus");
        await flushPromises();
        expect(wrapper.find(".v-input__details").text()).toBe("Shown on the profile");
        expect(mountEditor({ hideDetails: true }).find(".v-input__details").exists()).toBe(false);
    });

    it("marks its field touched when the editor loses focus", async () => {
        let touched: boolean | undefined;
        const wrapper = mount(VqForm, {
            props: { id: "f", action: "x" },
            slots: {
                default: ({ meta }: { meta: { touched: boolean } }) => {
                    touched = meta.touched;
                    return h(VqTextEditor, { name: "body" });
                }
            },
            global: { plugins: [vuetify, createPinia()] }
        });
        expect(touched).toBe(false);
        wrapper.findComponent({ name: "TinyEditorStub" }).vm.$emit("blur");
        await flushPromises();
        expect(touched).toBe(true);
    });

    it("passes placeholder and height to TinyMCE, which init overrides", () => {
        const init = (props: Record<string, unknown>) => initOf(mountEditor(props));
        expect(init({})).toMatchObject({ placeholder: "", height: 250 });
        expect(init({ placeholder: "Write here", height: 400 })).toMatchObject({
            placeholder: "Write here",
            height: 400
        });
        expect(init({ height: "60vh" })).toMatchObject({ height: "60vh" });
        expect(init({ height: "300" })).toMatchObject({ height: 300 });
        expect(init({ height: 400, init: { height: "50vh" } })).toMatchObject({ height: "50vh" });
    });

    // tinymce-vue replaces `init.license_key` with its own prop, set or not.
    it("takes TinyMCE's license_key from init, as any other option", () => {
        const key = (props: Record<string, unknown>, defaults = {}) =>
            mount(VqTextEditor, {
                props: { name: "body", ...props },
                global: { plugins: [createVuetify({ defaults: { VqTextEditor: defaults } })] }
            })
                .findComponent({ name: "TinyEditorStub" })
                .props("licenseKey");
        const init = { license_key: "gpl" };
        expect(key({})).toBeUndefined();
        expect(key({ init })).toBe("gpl");
        expect(key({}, { init })).toBe("gpl");
        expect(key({}, { licenseKey: "mine" })).toBe("mine");
        // The editor's own prop wins, as it always did.
        expect(key({ init, "license-key": "mine" })).toBe("mine");
        expect(key({ init, licenseKey: "mine" })).toBe("mine");
    });

    it("renders the label prop", () => {
        expect(mountEditor({ label: "Body" }).find("label").text()).toBe("Body");
        expect(mountEditor().find("label").exists()).toBe(false);
    });

    it("does not render an empty error message", () => {
        expect(mountEditor().find(".v-messages__message").exists()).toBe(false);
    });

    it("follows the Vuetify theme unless is-dark is set", async () => {
        const vuetify = createVuetify({ theme: { defaultTheme: "dark" } });
        const mountOnDark = (props: Record<string, unknown> = {}) =>
            mount(VqTextEditor, {
                props: { name: "body", ...props },
                global: { plugins: [vuetify] }
            });
        const looks = (wrapper: VueWrapper) => {
            const { skin, content_css } = initOf(wrapper);
            return [skin, content_css];
        };
        const light = ["oxide", "default"];
        const dark = ["oxide-dark", "dark"];

        const wrapper = mountOnDark();
        expect(looks(wrapper)).toEqual(dark);
        expect(looks(mountOnDark({ isDark: false }))).toEqual(light);
        expect(looks(mountEditor())).toEqual(light);
        expect(looks(mountEditor({ isDark: true }))).toEqual(dark);

        // TinyMCE reads its skin only when it starts, so a theme switch starts it again.
        const editor = wrapper.find("textarea").element;
        vuetify.theme.change("light");
        await flushPromises();
        expect(looks(wrapper)).toEqual(light);
        expect(wrapper.find("textarea").element).not.toBe(editor);
    });

    it("starts with a menu bar, plugins and a toolbar, which init replaces", () => {
        const { menubar, plugins, toolbar } = initOf(mountEditor());
        expect(menubar).toBe(true);
        expect(plugins).toContain("lists");
        expect(toolbar).toContain("bold");

        const init = { menubar: false, plugins: "table", toolbar: "undo redo" };
        expect(initOf(mountEditor({ init }))).toMatchObject(init);
    });

    it("forwards extra attrs to the editor", () => {
        const wrapper = mount(VqTextEditor, {
            props: { name: "body" },
            attrs: { "data-testid": "editor" },
            global
        });
        expect(wrapper.find("textarea").attributes("data-testid")).toBe("editor");
    });
});
