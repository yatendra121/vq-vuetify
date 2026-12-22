import type {
    ComponentOptionsMixin,
    ComputedOptions,
    DefineComponent,
    ExtractDefaultPropTypes,
    ExtractPropTypes,
    MethodOptions,
    PublicProps,
    SlotsType
} from "vue";

/** Internal — the instance type of a component constructor, generic ones included. */
// Vue has a type of this name, but the one of Vue 3.5.2, which the library supports, fails on
// VDataTableServer, VList and VBtn.
export type ComponentInstance<C> = C extends abstract new (...args: any) => infer I ? I : never;

/**
 * Internal — a template-facing component type with the given props and slots.
 * Exported components are typed as `typeof Impl & TemplateComponent<...>` when the
 * Vuetify component they wrap can't be used as-is (it requires props the wrapper
 * supplies, or promises slot props the wrapper doesn't pass).
 *
 * The `any[]` arguments matter: TypeScript adds such a constructor's props to every other
 * constructor of the intersection, as for a mixin. With `new ()` it is an overload of its
 * own, which a generic input (`VSelect`, `VCheckbox`) never gets to, so a missing `name`
 * isn't reported.
 */
export type TemplateComponent<Props, Slots> = new (...args: any[]) => {
    $props: Props;
    $slots: Slots;
};

/**
 * Internal — the `emits` option of a component with the given events, written as an interface
 * of listeners (`onSuccess`, `"onUpdate:page"`).
 */
export type EmitsOf<Events> = {
    [K in keyof Events as K extends `on${infer Name}` ? Uncapitalize<Name> : never]-?: (
        ...args: NonNullable<Events[K]> extends (...args: infer Args) => any ? Args : never
    ) => boolean;
};

type None = Record<never, never>;
/**
 * Internal — a component with the given props option, events and slots. The same type
 * `defineComponent` infers, but by reference to them: spelled out in the published
 * declarations, it loses the JSDoc of every event and of every prop with a default, which
 * editors show on hover.
 */
export type OwnComponent<Props, Events = None, Slots extends SlotsType = None> = DefineComponent<
    Props,
    None,
    None,
    ComputedOptions,
    MethodOptions,
    ComponentOptionsMixin,
    ComponentOptionsMixin,
    EmitsOf<Events>,
    string,
    PublicProps,
    Readonly<ExtractPropTypes<Props>> & Readonly<Events>,
    ExtractDefaultPropTypes<Props>,
    Slots
>;

/**
 * An HTTP method for a component's request. The common ones are suggested in the
 * editor; any other string is still accepted.
 */
// `string & {}` keeps the literals from collapsing into `string`, so editors still
// offer them as completions.
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | (string & {});
