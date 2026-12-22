import { defineComponent } from "vue";
import { VBtn, VSnackbarQueue } from "vuetify/components";
import { useMessageStore } from "../../stores/message";
import { useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance, TemplateComponent } from "../../types";

const VqMessageQueueImpl = defineComponent({
    name: "VqMessageQueue",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    setup(ownProps, { attrs, slots }) {
        const store = useMessageStore();
        const text = useVqText();
        const { defaults, given } = useVqDefaults(ownProps, "VqMessageQueue");
        const set = (prop: string) => given("VSnackbarQueue", prop);

        // VSnackbar styles the button in its actions slot, and VSnackbarQueue gives it the
        // color of `closable` and the text of `close-text`.
        const actions = ({ props }: { props: Record<string, unknown> }) => {
            const waiting = store.items.length;
            const label = waiting ? `${text("next")} (${waiting})` : text("close");
            return <VBtn {...props} text={!waiting && set("closeText") ? undefined : label} />;
        };

        return () => {
            const closable = set("closable") ?? true;
            return (
                <VSnackbarQueue
                    // The queue takes a message out as it shows it.
                    v-model={store.items}
                    location={set("location") ?? "top center"}
                    transition={set("transition") ?? "scale-transition"}
                    closable={closable}
                    {...defaults.value}
                    {...attrs}
                    v-slots={{
                        ...(closable !== false && { actions }),
                        ...slots
                    }}
                />
            );
        };
    }
});

/**
 * Renders the messages pushed through `useMessageInstance()`, one at a time, with
 * Vuetify's `VSnackbarQueue`. Mount it once, near the root of the app. Takes every
 * VSnackbarQueue prop (`location`, `timeout`, `variant`, ...) and slot.
 */
export const VqMessageQueue = VqMessageQueueImpl as typeof VqMessageQueueImpl &
    TemplateComponent<
        Omit<ComponentInstance<typeof VSnackbarQueue>["$props"], "modelValue">,
        Omit<ComponentInstance<typeof VSnackbarQueue>["$slots"], never>
    >;
/** The instance a template ref to `VqMessageQueue` holds. */
export type VqMessageQueue = ComponentInstance<typeof VqMessageQueueImpl>;
