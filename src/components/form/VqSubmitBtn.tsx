import { computed, defineComponent, inject } from "vue";
import { useFormStore } from "../../stores/form";
import { useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { formIdKey } from "../../composables/context";
import { VBtn } from "vuetify/components";
import type { ComponentInstance, OwnComponent } from "../../types";

const submitBtnProps = {
    /** `id` of the form to submit, for a button placed outside that form. */
    form: {
        type: String,
        default: undefined
    },
    /** Button text, when there is no default slot. Defaults to the locale's `submit`. */
    text: {
        type: String,
        default: undefined
    }
};

const VqSubmitBtnImpl = defineComponent({
    name: "VqSubmitBtn",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: submitBtnProps,
    setup(ownProps, { attrs, slots }) {
        const formStore = useFormStore();
        const text = useVqText();
        const { props, defaults, given } = useVqDefaults(ownProps);

        const injectedFormId = inject(formIdKey, undefined);

        // `form` targets a form from outside it, where nothing is injected.
        const state = computed(() => {
            const formId = props.form ?? injectedFormId?.value;
            return formId ? formStore.forms[formId] : undefined;
        });

        return () => (
            <VBtn
                color={given("VBtn", "color") ?? "primary"}
                loading={!!state.value?.busy}
                disabled={!!state.value?.disabled}
                {...{ type: "submit", form: props.form }}
                {...defaults.value}
                text={props.text ?? text("submit")}
                v-slots={slots}
                {...attrs}
            />
        );
    }
}) as OwnComponent<typeof submitBtnProps>;

/**
 * A submit `v-btn` that shows a loading state while its form's request is running.
 * Takes every VBtn prop, event and slot. It is `primary` unless the app sets another colour
 * for its buttons, with `createVuetify({ defaults: { VBtn: { color } } })`, or for this one,
 * with `defaults: { VqSubmitBtn: { color, variant, ... } }`.
 */
export const VqSubmitBtn = VqSubmitBtnImpl as typeof VqSubmitBtnImpl & typeof VBtn;
/** The instance a template ref to `VqSubmitBtn` holds. */
export type VqSubmitBtn = ComponentInstance<typeof VqSubmitBtnImpl>;
