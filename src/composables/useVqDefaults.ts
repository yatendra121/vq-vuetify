import { computed, type ComputedRef } from "vue";
import { useDefaults } from "vuetify";

/**
 * Internal — the props a Vq* component sets on the Vuetify component it renders, read
 * through Vuetify's defaults system, so an app restyles them as it does Vuetify's own:
 *
 * ```ts
 * createVuetify({ defaults: { VqSubmitBtn: { color: "secondary", variant: "tonal" } } })
 * ```
 *
 * Each key of `fallback` is looked up in `defaults[name]`, then `defaults.global`; the
 * library's own value is used when neither sets it (`undefined` means none). Props set
 * on the component itself still win, as they are spread after these.
 */
// Returned loosely typed: the values are props of the rendered Vuetify component, whose
// own prop types check them there.
export const useVqDefaults = (
    name: string,
    fallback: Record<string, unknown>
): ComputedRef<Record<string, any>> => {
    const configured = useDefaults({} as Record<string, unknown>, name);
    return computed(() => {
        const props: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(fallback)) {
            const resolved = configured[key] ?? value;
            if (resolved !== undefined) props[key] = resolved;
        }
        return props;
    });
};
