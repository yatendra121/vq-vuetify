import {
    camelize,
    computed,
    getCurrentInstance,
    inject,
    mergeProps,
    nextTick,
    onScopeDispose,
    ref,
    shallowRef,
    watch,
    type ComponentPublicInstance,
    type ExtractPublicPropTypes,
    type PropType,
    type Ref,
    type VNode
} from "vue";
import { FormContextKey, useField } from "vee-validate";
import { useRules } from "vuetify";
import type { VInput } from "vuetify/components";
import { formResettingKey, formValidateOnKey } from "./context";
import { camelizeKeys } from "../utils/attrs";
import type { ComponentInstance, TemplateComponent } from "../types";

type RuleResult = string | boolean;
/**
 * A validation rule, as Vuetify's inputs take it: `(value) => true | "message"` (or a
 * Promise of one), or a fixed result. With Vuetify's `createRulesPlugin` in the app, a
 * string is the name of a rule instead: `"required"` or `["minLength", 8, "Too short"]`.
 */
export type VqFieldRule =
    | RuleResult
    | PromiseLike<RuleResult>
    | ((value: any) => RuleResult | PromiseLike<RuleResult>)
    | [name: string, options: any, message?: string];
/** When a field validates: on every change (`input`), when it loses focus (`blur`), or on submit. */
export type VqValidateOn = "input" | "blur" | "submit";

/** Internal — the props every Vq* field takes. */
export const vqFieldProps = {
    /** Path of the field in the enclosing form's values, e.g. `email` or `address.city`. */
    name: {
        type: String,
        required: true as const
    },
    /** The field's value, for `v-model`; kept in step with the form's value at `name`. */
    modelValue: {
        type: null as unknown as PropType<unknown>,
        default: undefined
    },
    /**
     * Vuetify rules, `(value) => true | "message"`, checked by the form like its schema:
     * they block submitting. Ignored when the form has a `validation-schema`, as
     * vee-validate ignores field rules then; put the rule in the schema instead.
     */
    rules: {
        type: Array as PropType<readonly VqFieldRule[]>,
        default: undefined
    },
    /**
     * When the field validates: `"input"` (every change), `"blur"`, or `"submit"`. Defaults
     * to the form's `validate-on`, else `"submit"`. Whatever the mode, a field showing an
     * error validates again on every change, so the error clears once it is fixed.
     */
    validateOn: {
        type: String as PropType<VqValidateOn>,
        default: undefined
    }
};

/** Internal — the events every Vq* field emits. */
export const vqFieldEmits = {
    /** The field's value changed, from the input or from the form. */
    "update:modelValue": (_value: unknown) => true
};

/**
 * Internal — the props a Vq* field adds to its Vuetify input. `modelValue` is left out:
 * typed for every input at once, it would widen the type of the input's own.
 */
export type VqFieldProps = Omit<ExtractPublicPropTypes<typeof vqFieldProps>, "modelValue">;

/**
 * Internal — the methods on a template ref to a Vq* field that aren't the Vuetify input's, as
 * the form validates the field and holds its value. Their signatures are Vuetify's.
 */
interface VqFieldMethods {
    /** Validates the value and resolves to its errors. The field shows them, unless `silent`. */
    validate: (silent?: boolean) => Promise<string[]>;
    /** Puts the starting value back, without an error. */
    reset: () => Promise<void>;
    /** Clears the error and keeps the value. */
    resetValidation: () => Promise<void>;
}

/**
 * Internal — the template type of a Vq* field: the Vuetify input it renders, so its props,
 * events and slots are suggested and `v-model` keeps its value type, plus the field's own
 * props, and its methods for `useTemplateRef()`.
 */
export type VqFieldComponent<Input, OwnProps = VqFieldProps> = Input &
    TemplateComponent<OwnProps, Record<never, never>> &
    (new (...args: any[]) => VqFieldMethods);

/** Internal — what a template ref to a Vq* field has besides its props: all of the Vuetify input's. */
export type VqFieldRef<Input> = VqFieldMethods &
    Omit<ComponentInstance<Input>, keyof ComponentPublicInstance | keyof VqFieldMethods>;

/** Internal — what a template ref to a Vq* field holds. */
export type VqFieldInstance<Input, OwnProps = VqFieldProps> = ComponentPublicInstance<OwnProps> &
    VqFieldRef<Input>;

/**
 * Internal — a boolean attr as the app set it: `disabled` and `disabled=""` are `true`,
 * `:disabled="false"` is `false`, and an unset attr is `undefined`, so the form decides.
 */
export const booleanAttr = (attrs: Record<string, unknown>, name: string) => {
    const value = attrs[name];
    return value == null ? undefined : value !== false && value !== "false";
};

const vInputProps = [
    "disabled",
    "readonly",
    "hideDetails",
    "hint",
    "persistentHint",
    "messages",
    "maxErrors"
] as const;

/**
 * Internal — the VInput props of a field whose input has no message area or form state of
 * its own, so it is drawn inside a `VInput`. Vuetify's other inputs have them already.
 */
export type VqInputProps = Pick<
    ComponentInstance<typeof VInput>["$props"],
    (typeof vInputProps)[number] | "errorMessages"
>;

/** Internal — for a field drawn inside a `VInput`: the attrs that go to it, and those for the input. */
export const splitInputAttrs = (attrs: Record<string, unknown>) => {
    const input: Record<string, unknown> = {};
    const rest: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(attrs)) {
        const key = camelize(name);
        if ((vInputProps as readonly string[]).includes(key)) input[key] = value;
        else rest[name] = value;
    }
    return { input: input as VqInputProps, rest };
};

/** Internal — what VInput's default slot gives the input drawn in it. */
export interface VInputSlotProps {
    isDisabled: Readonly<Ref<boolean>>;
    isReadonly: Readonly<Ref<boolean>>;
    /** Id of the message row, while it is shown. */
    messagesId: Readonly<Ref<string | undefined>>;
}

/**
 * Internal — for a text field with a menu that takes the focus, such as a time picker's:
 * moving there isn't leaving the field, or `validate-on="blur"` would show "Required" while
 * the user picks a value. Calls `onFocused` with whether the text or the open menu is in use.
 *
 * Whether the menu is open comes from the vnode of its VMenu, which gets `menuProps()`:
 * VColorInput has no event for it, and the `update:menu` of the others isn't emitted when
 * the app closes the menu with `v-model:menu`. The app's own `menu-props`, from `attrs` or
 * `defaults`, still apply.
 */
export const useMenuFocus = (
    onFocused: (focused: boolean) => void,
    defaults: Readonly<Ref<Record<string, unknown>>>,
    attrs: Record<string, unknown>
) => {
    let inText = false;
    let inMenu = false;
    const menuListener = {
        onVnodeUpdated: (menu: VNode) => {
            const open = !!menu.props?.modelValue;
            if (open === inMenu) return;
            inMenu = open;
            onFocused(inText || inMenu);
        }
    };
    return {
        onTextFocused: (focused: boolean) => {
            inText = focused;
            onFocused(inText || inMenu);
        },
        menuProps: () => {
            const { menuProps } = { ...defaults.value, ...camelizeKeys(attrs) };
            return mergeProps(menuListener, (menuProps ?? {}) as Record<string, unknown>);
        }
    };
};

const asList = (value: unknown): string[] =>
    value == null || value === "" ? [] : Array.isArray(value) ? value : [String(value)];

/**
 * Internal — binds a Vq* field to the form field `props.name` with vee-validate.
 *
 * - `update(value)` is for changes made in the input. It validates when `validate-on`
 *   includes `input`, or when the field already shows an error. Changes made by the form
 *   (`setFieldValue`, `reset`) don't validate, so a reset doesn't show errors.
 * - `onFocused(false)` marks the field touched, and validates for `validate-on="blur"`.
 *   `focused` is whether it is in use.
 * - `errorMessages()` puts the validation error first and any `error-messages` the app
 *   passed after it; `inputAttrs()` are the other attrs, for the input, with `aria-invalid`
 *   while there is an error. Call both in render.
 * - `exposed` is for `expose()`: a template ref to the field has what one to the input has,
 *   such as `focus()`. `inputAttrs()` hold the ref to it.
 * - `v-model` on the field follows the form's value both ways.
 */
export const useVqField = <T = unknown>(
    props: VqFieldProps,
    attrs: Record<string, unknown>,
    options: {
        label?: () => string | undefined;
        /**
         * The value the field starts with when the form has none at `name`, such as `false`
         * for an unchecked checkbox, so it is submitted instead of left out. Applied again
         * when `name` changes to a path without a value.
         */
        emptyValue?: () => unknown;
    } = {}
) => {
    const formValidateOn = inject(formValidateOnKey, undefined);
    const formResetting = inject(formResettingKey, undefined);
    const form = inject(FormContextKey, undefined);
    const label = options.label ?? (() => attrs.label as string | undefined);

    // One stable validator that reads `props.rules` when it runs. Passing the array itself
    // would make vee-validate re-validate whenever it changes, and an inline
    // `:rules="[v => ...]"` is a new array on every render, so that would never settle.
    // A rule is a function or a fixed result, as in Vuetify; the first failure wins.
    // Vuetify looks up the named ones, when the app has its rules plugin.
    // Its type wants a rule to be either sync or async; one here may be both.
    const rules = useRules(() => (props.rules ?? []) as []) as Ref<VqFieldRule[]>;
    const validate = async (value: unknown) => {
        for (const rule of rules.value) {
            const result = await (typeof rule === "function" ? rule(value) : rule);
            if (result !== true) return result;
        }
        return true;
    };
    if (props.rules?.length && form?.schema) {
        console.warn(
            `[@qnx/vuetify] Field "${props.name}" has rules, but its form has a validation-schema, so they are ignored. Put the rule in the schema.`
        );
    }

    const field = useField<T>(() => props.name, validate as never, {
        validateOnValueUpdate: false,
        syncVModel: true,
        label
    });

    // Without resetting a value the form already has, such as one from `initialValues`.
    const applyEmptyValue = () => {
        const empty = options.emptyValue?.();
        if (field.value.value === undefined && empty !== undefined) {
            field.resetField({ value: empty as T });
        }
    };
    applyEmptyValue();
    // vee-validate moves the field to the new path in a nextTick of its own, which writes
    // the value it reads there; this one is queued after it, unless the field is gone.
    let active = true;
    onScopeDispose(() => (active = false));
    watch(
        () => props.name,
        () => nextTick(() => active && applyEmptyValue())
    );

    const mode = computed(() => props.validateOn ?? formValidateOn?.value ?? "submit");

    const update = (value: unknown) => {
        // VForm empties its inputs before the form gets its starting values back. Validating
        // the empty value would end after the reset, and show its error next to a valid one.
        if (formResetting?.()) return;
        field.handleChange(value, mode.value.includes("input") || !!field.errorMessage.value);
    };

    const focused = ref(false);
    const onFocused = async (value: boolean) => {
        focused.value = value;
        if (value) return;
        // Some inputs store what was typed as they lose focus, after this event: VDateInput
        // and VTimeInput right away, a multiple VCombobox in a watcher. Validate that value.
        await Promise.resolve();
        await nextTick();
        field.handleBlur(undefined, mode.value.includes("blur"));
    };

    const input = shallowRef<object>();
    // Functions, called in render: attrs are not reactive, so a computed would go stale.
    const errorMessages = () => [
        ...asList(field.errorMessage.value),
        ...asList(attrs.errorMessages ?? attrs["error-messages"])
    ];
    const inputAttrs = () => {
        const rest: Record<string, unknown> = {
            ref: input,
            // Vuetify links the message to the input, but doesn't mark the input itself
            // invalid; screen readers announce "invalid entry" from this. An app's own
            // `aria-invalid` comes after it, and wins.
            "aria-invalid": errorMessages().length > 0 ? "true" : undefined,
            ...attrs
        };
        delete rest.errorMessages;
        delete rest["error-messages"];
        return rest;
    };

    // Vue ends a template ref at the component it is on, so a wrapper passes on that of its
    // input itself, as Vuetify's own do (its helper for it isn't exported). The input's
    // validation methods don't know the form's rules, and its reset empties the value.
    const own: VqFieldMethods = {
        validate: async (silent) =>
            (await field.validate({ mode: silent ? "silent" : "force" })).errors,
        reset: async () => field.resetField(),
        resetValidation: async () => field.setErrors([])
    };
    const vm = getCurrentInstance()!;
    // `vm.proxy` is what a ref holds without `expose()`: the field's props, `$el`, ...
    const holder = (key: PropertyKey): object =>
        [own, vm.proxy, input.value].find((source) => source && key in source) ?? own;
    const exposed = new Proxy(own, {
        has: (_, key) => key in holder(key),
        get: (_, key) => Reflect.get(holder(key), key),
        set: (_, key, value) => Reflect.set(holder(key), key, value)
    });

    return { ...field, update, focused, onFocused, errorMessages, inputAttrs, exposed };
};
