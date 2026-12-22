import { defineComponent, inject, onBeforeUnmount } from "vue";
import { VBtn } from "vuetify/components";
import { useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { vqListKey } from "../../composables/context";
import type { ComponentInstance } from "../../types";

// `builtIn` is the button VqList renders itself. One the app places in the list
// counts with the list, which then leaves its own out instead of showing two.
const defineLoadMoreBtn = (builtIn: boolean) =>
    defineComponent({
        name: "VqListLoadMoreBtn",
        // Attrs go to the button, which isn't rendered once the list is finished.
        inheritAttrs: false,
        setup(ownProps, { attrs, slots }) {
            const vqList = inject(vqListKey, undefined);
            if (vqList && !builtIn) onBeforeUnmount(vqList.addLoadMoreBtn());

            const text = useVqText();
            const { defaults, given } = useVqDefaults(ownProps);

            return () =>
                vqList?.finished.value ? null : (
                    // Loading, not disabled: a disabled button drops keyboard focus to the page.
                    // A click while loading waits for that page instead of asking for another.
                    <VBtn
                        color={given("VBtn", "color") ?? "primary"}
                        loading={vqList?.loading.value}
                        text={text("loadMore")}
                        {...defaults.value}
                        {...{ onClick: () => vqList?.loadMore() }}
                        v-slots={slots}
                        {...attrs}
                    />
                );
        }
    });

const VqListLoadMoreBtnImpl = defineLoadMoreBtn(false);

/** Internal — the button VqList shows below the list when the app places none. */
export const BuiltInLoadMoreBtn = defineLoadMoreBtn(true);

/**
 * A `v-btn` that loads the next page of the enclosing `VqList`, and hides once every
 * item is loaded. While one is in the list, the list doesn't show its own button.
 * Takes every VBtn prop, event and slot.
 */
export const VqListLoadMoreBtn = VqListLoadMoreBtnImpl as typeof VqListLoadMoreBtnImpl &
    typeof VBtn;
/** The instance a template ref to `VqListLoadMoreBtn` holds. */
export type VqListLoadMoreBtn = ComponentInstance<typeof VqListLoadMoreBtnImpl>;
