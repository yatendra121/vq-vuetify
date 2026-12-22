import { computed, getCurrentInstance, inject, useAttrs, type ComputedRef, type Ref } from "vue";
import { useDefaults } from "vuetify";
import { hyphenate } from "../utils/attrs";

// Vuetify's own key for the defaults it provides; `vuetify` doesn't export it.
const DefaultsKey = Symbol.for("vuetify:defaults");

/**
 * Internal — a Vq* component's props and those it passes to the Vuetify component it
 * renders, both from Vuetify's defaults system, so an app sets them as it does Vuetify's:
 *
 * ```ts
 * createVuetify({
 *     defaults: { VqSubmitBtn: { color: "secondary" }, VqDataTable: { itemsPerPage: 25 } }
 * })
 * ```
 *
 * `name` below is the component's own, or the one it has in Vuetify's `aliases`.
 *
 * - `props` are the component's own props. One the app leaves unset comes from
 *   `defaults[name]`, else `defaults.global`, else its declared default. Use them instead
 *   of the ones `setup` gets.
 * - `defaults` are the other props set in `defaults[name]`, for the rendered component
 *   (`class` and `style` too), without nested component defaults such as `VBtn`, which
 *   Vuetify applies to the components inside. Each key of `fallback` is the library's own
 *   value, used when neither `defaults[name]` nor `defaults.global` sets it. Props set on
 *   the component itself still win, as they are spread after these.
 * - `inner(component)` are the defaults the app set for a Vuetify component this one renders,
 *   such as `VDialog`, for a value of ours that must give way to them.
 * - `nested(component)` are only those the app set for it inside this component's own, such as
 *   `VBtn` in `defaults.VqDataTable`.
 * - `given(component, prop)` is the value the app gave a prop of the Vuetify component the
 *   attrs go to: as an attr, by either spelling, or in one of these defaults.
 */
// `defaults` is loosely typed: the values are props of the rendered Vuetify component,
// whose own prop types check them there.
export const useVqDefaults = <T extends object>(
    ownProps: T,
    fallback: Record<string, unknown> = {}
): {
    props: T;
    defaults: ComputedRef<Record<string, any>>;
    inner: (component: string) => Record<string, any>;
    nested: (component: string) => Record<string, any>;
    given: (component: string, prop: string) => any;
} => {
    const attrs = useAttrs();
    const { name, props: declared } = getCurrentInstance()!.type as {
        name: string;
        props?: object;
    };
    const own = new Set(Object.keys(declared ?? {}));
    const provided = inject<Ref<Record<string, any> | undefined> | undefined>(
        DefaultsKey,
        undefined
    );
    // Also provides the nested defaults, such as `defaults.VqSubmitBtn.VBtn`.
    const props = useDefaults(ownProps) as T & Record<string, unknown>;

    const defaults = computed(() => {
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(provided?.value?.[name] ?? {})) {
            const nested = key[0] === key[0]?.toUpperCase() && key[0] !== key[0]?.toLowerCase();
            if (!nested && !own.has(key) && value !== undefined) result[key] = value;
        }
        for (const [key, value] of Object.entries(fallback)) {
            const resolved = props[key] ?? value;
            if (resolved !== undefined) result[key] = resolved;
        }
        return result;
    });
    const nested = (component: string) => provided?.value?.[name]?.[component] ?? {};
    const inner = (component: string) => ({
        ...provided?.value?.global,
        ...provided?.value?.[component],
        ...nested(component)
    });
    const given = (component: string, prop: string) =>
        attrs[prop] ?? attrs[hyphenate(prop)] ?? defaults.value[prop] ?? inner(component)[prop];
    return { props, defaults, inner, nested, given };
};
