import { computed, defineComponent } from "vue";
import { VBtn, VSnackbarQueue } from "vuetify/components";
import { useMessageStore } from "../../stores/message";
import { useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { camelizeKeys } from "../../utils/attrs";
import type { ComponentInstance, TemplateComponent } from "../../types";

const VqMessageQueueImpl = defineComponent({
    name: "VqMessageQueue",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    setup(ownProps, { attrs, slots }) {
        const messageStore = useMessageStore();
        const text = useVqText();
        const { defaults, inner } = useVqDefaults(ownProps, "VqMessageQueue");

        const queue = computed(() =>
            messageStore.items.map(({ message, color }) => ({ text: message, color }))
        );

        // The queue takes a message out as it shows it, emitting the ones still waiting.
        const onUpdate = (waiting: unknown[]) => {
            while (messageStore.items.length > waiting.length) messageStore.removeMessage();
        };

        return () => {
            // What the app set: here, or for either component in its Vuetify defaults.
            const set: Record<string, any> = {
                ...inner("VSnackbarQueue"),
                ...defaults.value,
                ...camelizeKeys(attrs)
            };
            const closable = set.closable ?? true;
            // VSnackbar styles the button in its actions slot, and VSnackbarQueue gives it
            // the color of `closable` and the text of `close-text`.
            const actions = ({ props }: { props: Record<string, unknown> }) => {
                const waiting = messageStore.items.length;
                const label = waiting ? `${text("next")} (${waiting})` : text("close");
                return <VBtn {...props} text={!waiting && set.closeText ? undefined : label} />;
            };
            return (
                <VSnackbarQueue
                    modelValue={queue.value}
                    onUpdate:modelValue={onUpdate}
                    location={set.location ?? "top center"}
                    transition={set.transition ?? "scale-transition"}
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
