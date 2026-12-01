import { defineComponent, inject, Ref } from "vue";
import { VBtn } from "vuetify/components";
import { useVqLocale } from "../../../config/locale";
import type { ComponentInstance } from "../../../types/component";
interface VqListInjection {
    loading: Ref<boolean>;
    finished: Ref<boolean>;
    tableListId: string;
    loadMore: () => void;
}
const VqListLoadMoreBtnImpl = defineComponent({
    name: "VqListLoadMoreBtn",
    // Attrs go to the button, which isn't rendered once the list is finished.
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
        const vqList = inject<VqListInjection | undefined>("vqList", undefined);

        const locale = useVqLocale();

        return () => (
            <>
                {!vqList?.finished.value && (
                    <VBtn
                        loading={vqList?.loading.value}
                        disabled={vqList?.loading.value}
                        color="primary"
                        {...{ onClick: () => vqList?.loadMore() }}
                        v-slots={slots}
                        {...attrs}
                    >
                        {locale.loadMore}
                    </VBtn>
                )}
            </>
        );
    }
});

 
/**
 * A `v-btn` that loads the next page of the enclosing `VqList`, and hides once every
 * item is loaded. Takes every VBtn prop, event and slot.
 */
export const VqListLoadMoreBtn = VqListLoadMoreBtnImpl as typeof VqListLoadMoreBtnImpl & typeof VBtn;
/** The instance a template ref to `VqListLoadMoreBtn` holds. */
export type VqListLoadMoreBtn = ComponentInstance<typeof VqListLoadMoreBtnImpl>;
