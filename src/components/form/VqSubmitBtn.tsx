import { computed, defineComponent, PropType } from "vue";
import { useFormStore } from "../../stores/form";
import { useVqLocale } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { injectFormId } from "../../composables/context";
import { VBtn } from "vuetify/components";
import type { ComponentInstance } from "../../types";

const VqSubmitBtnImpl = defineComponent({
    name: "VqSubmitBtn",
    props: {
        /** `id` of the form to submit, for a button placed outside that form. */
        form: {
            type: String,
            default: undefined
        },
        /** Button text, when there is no default slot. Defaults to the locale's `submit`. */
        text: {
            type: String as PropType<string>,
            default: undefined
        }
    },
    setup(props, { attrs, slots }) {
        const formStore = useFormStore();
        const locale = useVqLocale();
        const defaults = useVqDefaults("VqSubmitBtn", { color: "primary" });

        const injectedFormId = injectFormId();

        // `form` targets a form from outside it, where nothing is injected.
        const loading = computed(() => {
            const formId = props.form ?? injectedFormId?.value;
            return !!(formId && formStore.forms[formId]?.busy);
        });

        return () => (
            <>
                <VBtn
                    loading={loading.value}
                    {...{ type: "submit", form: props.form }}
                    {...defaults.value}
                    v-slots={{
                        ...slots,
                        default: () => (slots.default ? slots.default() : (props.text ?? locale.submit))
                    }}
                    {...attrs}
                ></VBtn>
            </>
        );
    }
});

/**
 * A submit `v-btn` that shows a loading state while its form's request is running.
 * Takes every VBtn prop, event and slot. Its `primary` colour can be changed app-wide
 * with `createVuetify({ defaults: { VqSubmitBtn: { color, variant, ... } } })`.
 */
export const VqSubmitBtn = VqSubmitBtnImpl as typeof VqSubmitBtnImpl & typeof VBtn;
/** The instance a template ref to `VqSubmitBtn` holds. */
export type VqSubmitBtn = ComponentInstance<typeof VqSubmitBtnImpl>;
