import type { App, Component } from "vue";

/** Internal — a Vue plugin that registers each component globally under its export name. */
export const createVqPlugin = (components: Record<string, Component>) => ({
    install: (app: App) => {
        for (const [name, component] of Object.entries(components)) {
            app.component(name, component);
        }
    }
});
