import type {
    ComponentOptionsMixin,
    DefineComponent,
    ExtractDefaultPropTypes,
    ExtractPropTypes,
    PublicProps
} from "vue";

/** Internal — no props, events, slots or exposed members. */
export type None = Record<never, never>;

/** Internal — a component's slots in TSX: `<VqForm v-slots={{ default: ... }}>`. */
export interface VSlots<Slots> {
    /** For TSX: the component's slots. */
    "v-slots"?: Slots;
}

/**
 * Internal — a template-facing component type with the given props and slots, and what a
 * template ref to it has besides them.
 * Exported components are typed as `typeof Impl & TemplateComponent<...>` when the
 * Vuetify component they wrap can't be used as-is (it requires props the wrapper
 * supplies, or promises slot props the wrapper doesn't pass).
 *
 * The `any[]` arguments matter: TypeScript adds such a constructor's props to every other
 * constructor of the intersection, as for a mixin. With `new ()` it is an overload of its
 * own, which a generic input (`VSelect`, `VCheckbox`) never gets to, so a missing `name`
 * isn't reported.
 */
export type TemplateComponent<Props, Slots = None, Exposed = None> = new (...args: any[]) => {
    $props: Props;
    $slots: Slots;
} & Exposed;

/**
 * Internal — the `emits` option of a component with the given events, written as an interface
 * of listeners (`onSuccess`, `"onUpdate:page"`).
 */
export type EmitsOf<Events> = {
    [K in keyof Events as K extends `on${infer Name}` ? Uncapitalize<Name> : never]-?: (
        ...args: NonNullable<Events[K]> extends (...args: infer Args) => any ? Args : never
    ) => boolean;
};

/**
 * Internal — a component with the given props option and events, and what it passes to
 * `expose()`. The type `defineComponent` infers, but by reference to them: spelled out in the
 * published declarations, it loses the JSDoc of every event and of every prop with a default,
 * which editors show on hover. `defineComponent` also leaves out what is exposed.
 */
// No computed or methods: Vue's defaults for the two, `ComputedOptions` and `MethodOptions`,
// give a template ref every name there is, so a misspelled one isn't reported.
export type OwnComponent<Props, Events = None, Exposed = None> = DefineComponent<
    Props,
    Exposed,
    None,
    None,
    None,
    ComponentOptionsMixin,
    ComponentOptionsMixin,
    EmitsOf<Events>,
    string,
    PublicProps,
    Readonly<ExtractPropTypes<Props>> & Readonly<Events>,
    ExtractDefaultPropTypes<Props>
>;

/**
 * An HTTP method for a component's request. The common ones are suggested in the
 * editor; any other string is still accepted.
 */
// `string & {}` keeps the literals from collapsing into `string`, so editors still
// offer them as completions.
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | (string & {});
