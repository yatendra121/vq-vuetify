import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vuetify from "vite-plugin-vuetify";
import vueJsx from "@vitejs/plugin-vue-jsx";
import { resolve } from "path";

// https://vitejs.dev/config/
export default defineConfig({
    resolve: {
        alias: {
            "@": resolve(__dirname, "./src")
        }
    },
    plugins: [
        vue(),
        vuetify({
            autoImport: false,
            styles: "none"
        }),
        vueJsx()
    ],
    define: { "process.env": {} },
    build: {
        lib: {
            entry: {
                index: resolve(__dirname, "src/index.ts"),
                integrations: resolve(__dirname, "src/integrations.ts")
            },
            fileName: (format, entryName) => `${entryName}.js`,
            formats: ["es"]
        },
        rolldownOptions: {
            // One file per module. In a single file, every Vuetify component any of ours uses
            // is imported by whatever an app imports, and its bundler keeps them all.
            output: { preserveModules: true, preserveModulesRoot: "src" },
            external: (id) =>
                [
                    "vue",
                    "vuetify",
                    "vee-validate",
                    "@qnx/composables",
                    "axios",
                    "pinia",
                    "@tinymce/tinymce-vue"
                ].some((pkg) => id === pkg || id.startsWith(pkg + "/"))
        }
    }
});
