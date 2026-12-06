import type { App, Component } from "vue";

/**
 * Internal — a Vue plugin that registers each component globally under its export name,
 * then runs `setup` with the options given to `app.use(plugin, options)`.
 */
export const createVqPlugin = <TOptions = never>(
    components: Record<string, Component>,
    setup?: (app: App, options: TOptions | undefined) => void
) => ({
    install: (app: App, options?: TOptions) => {
        for (const [name, component] of Object.entries(components)) {
            app.component(name, component);
        }
        setup?.(app, options);
    }
});
