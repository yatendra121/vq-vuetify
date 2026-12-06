import { computed, getCurrentInstance, inject, type ComputedRef, type Ref } from "vue";
import { useDefaults } from "vuetify";

// Vuetify's own key for the defaults it provides; `vuetify` doesn't export it.
const DefaultsKey = Symbol.for("vuetify:defaults");

/**
 * Internal — the props a Vq* component passes to the Vuetify component it renders, from
 * Vuetify's defaults system, so an app restyles it as it does Vuetify's own:
 *
 * ```ts
 * createVuetify({ defaults: { VqSubmitBtn: { color: "secondary", size: "large" } } })
 * ```
 *
 * Every prop set in `defaults[name]` is passed on (`class` and `style` too), except the
 * component's own declared props and nested component defaults such as `VBtn`, which
 * Vuetify applies to the components inside. Each key of `fallback` is the library's own
 * value, used when neither `defaults[name]` nor `defaults.global` sets it. Props set on
 * the component itself still win, as they are spread after these.
 *
 * `option(key)` reads the configured default of one of the component's own props.
 */
// Returned loosely typed: the values are props of the rendered Vuetify component, whose
// own prop types check them there.
export const useVqDefaults = (
    name: string,
    fallback: Record<string, unknown> = {}
): ComputedRef<Record<string, any>> & { option: (key: string) => unknown } => {
    const own = new Set(Object.keys((getCurrentInstance()?.type as any)?.props ?? {}));
    const defaults = inject<Ref<Record<string, any> | undefined> | undefined>(
        DefaultsKey,
        undefined
    );
    // Also provides the nested defaults, such as `defaults.VqSubmitBtn.VBtn`.
    const configured = useDefaults({} as Record<string, unknown>, name);

    const props = computed(() => {
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(defaults?.value?.[name] ?? {})) {
            const nested = key[0] === key[0]?.toUpperCase() && key[0] !== key[0]?.toLowerCase();
            if (!nested && !own.has(key) && value !== undefined) result[key] = value;
        }
        for (const [key, value] of Object.entries(fallback)) {
            const resolved = configured[key] ?? value;
            if (resolved !== undefined) result[key] = resolved;
        }
        return result;
    });
    return Object.assign(props, { option: (key: string) => configured[key] });
};
