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
        const defaults = useVqDefaults("VqListLoadMoreBtn", { color: "primary" });

        return () =>
            vqList?.finished.value ? null : (
                // Loading, not disabled: a disabled button drops keyboard focus to the page.
                // A click while loading waits for that page instead of asking for another.
                <VBtn
                    loading={vqList?.loading.value}
                    {...defaults.value}
                    text={text("loadMore")}
                    {...{ onClick: () => vqList?.loadMore() }}
                    v-slots={slots}
                    {...attrs}
                />
            );
    }
});

/**
 * A `v-btn` that loads the next page of the enclosing `VqList`, and hides once every
 * item is loaded. Takes every VBtn prop, event and slot.
 */
export const VqListLoadMoreBtn = VqListLoadMoreBtnImpl as typeof VqListLoadMoreBtnImpl &
    typeof VBtn;
/** The instance a template ref to `VqListLoadMoreBtn` holds. */
export type VqListLoadMoreBtn = ComponentInstance<typeof VqListLoadMoreBtnImpl>;
