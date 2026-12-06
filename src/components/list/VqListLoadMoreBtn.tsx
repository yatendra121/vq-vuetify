import { defineComponent } from "vue";
import { VBtn } from "vuetify/components";
import { useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { injectVqList } from "../../composables/context";
import type { ComponentInstance } from "../../types";

const VqListLoadMoreBtnImpl = defineComponent({
    name: "VqListLoadMoreBtn",
    // Attrs go to the button, which isn't rendered once the list is finished.
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
        const vqList = injectVqList();

        const text = useVqText();
        const defaults = useVqDefaults("VqListLoadMoreBtn", { color: "primary", variant: undefined });

        return () => (
            <>
                {!vqList?.finished.value && (
                    <VBtn
                        loading={vqList?.loading.value}
                        disabled={vqList?.loading.value}
                        {...defaults.value}
                        {...{ onClick: () => vqList?.loadMore() }}
                        v-slots={slots}
                        {...attrs}
                    >
                        {text("loadMore")}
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
