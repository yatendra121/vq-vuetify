import { defineConfig } from "vitest/config";
import vueJsx from "@vitejs/plugin-vue-jsx";

export default defineConfig({
    plugins: [vueJsx()],
    test: {
        server: {
            deps: {
                inline: ["vuetify"]
            }
        },
        environment: "jsdom",
        exclude: ["**/node_modules/**", "**/dist/**", ".claude/**"],
        setupFiles: ["./vitest.setup.ts"],
        coverage: {
            provider: "v8",
            include: ["src/**"],
            exclude: ["src/**/__tests__/**"],
            reporter: ["text", "html"],
            // Every line and branch is tested; a change that leaves one untested fails.
            thresholds: { 100: true }
        }
    }
});
