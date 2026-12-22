/** Internal — the instance type of a component constructor, generic ones included. */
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
 * An HTTP method for a component's request. The common ones are suggested in the
 * editor; any other string is still accepted.
 */
// `string & {}` keeps the literals from collapsing into `string`, so editors still
// offer them as completions.
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | (string & {});

/**
 * Internal — the template type of a Vq* field: the Vuetify input it renders (`Input`), so
 * its props, events and slots are suggested and `v-model` keeps the input's value type,
 * plus the wrapper's own props (`name`, `rules`, `validate-on`...). The wrapper's
 * `modelValue` is left out: typed for every input at once, it would widen the input's.
 */
export type VqFieldComponent<
    Impl extends abstract new (...args: any) => { $props: object },
    Input
> = Input &
    TemplateComponent<
        Omit<InstanceType<Impl>["$props"], "modelValue" | "onUpdate:modelValue">,
        Record<never, never>
    >;
