import { defineConfig } from "vite";
import vueJsx from "@vitejs/plugin-vue-jsx";
import { peerDependencies } from "./package.json";

const peers = Object.keys(peerDependencies);

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [vueJsx()],
    build: {
        lib: {
            entry: { index: "src/index.ts", integrations: "src/integrations.ts" },
            formats: ["es"]
        },
        rolldownOptions: {
            // One file per module. In a single file, every Vuetify component any of ours uses
            // is imported by whatever an app imports, and its bundler keeps them all.
            output: { preserveModules: true, preserveModulesRoot: "src" },
            external: (id) => peers.some((peer) => id === peer || id.startsWith(`${peer}/`))
        }
    }
});
