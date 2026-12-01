import { Ref, computed, defineComponent, inject, PropType } from "vue";
import { useFormStore } from "../../store/reactivity/form";
import { useVqLocale } from "../../config/locale";
import { VBtn } from "vuetify/components";
import type { ComponentInstance } from "../../types/component";

const VqSubmitBtnImpl = defineComponent({
    name: "VqSubmitButton",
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

        const injectedFormId = inject<Readonly<Ref<string | undefined>> | undefined>(
            "formId",
            undefined
        );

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
                    color="primary"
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
 * Takes every VBtn prop, event and slot.
 */
export const VqSubmitBtn = VqSubmitBtnImpl as typeof VqSubmitBtnImpl & typeof VBtn;
/** The instance a template ref to `VqSubmitBtn` holds. */
export type VqSubmitBtn = ComponentInstance<typeof VqSubmitBtnImpl>;
