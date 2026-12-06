import { computed, defineComponent } from "vue";
import { VBtn, VSnackbarQueue } from "vuetify/components";
import { useMessageStore } from "../../stores/message";
import { useVqLocale, useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance, TemplateComponent } from "../../types";

const VqMessageQueueImpl = defineComponent({
    name: "VqMessageQueue",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
        const messageStore = useMessageStore();
        const locale = useVqLocale();
        const text = useVqText();
        const defaults = useVqDefaults("VqMessageQueue", {
            timeout: 2500,
            location: "top center",
            transition: "scale-transition",
            variant: undefined,
            rounded: undefined
        });

        const queue = computed(() =>
            messageStore.items.map(({ message, color }) => ({ text: message, color }))
        );

        // The queue takes a message out as it shows it, emitting the ones still waiting.
        const onUpdate = (waiting: unknown[]) => {
            while (messageStore.items.length > waiting.length) messageStore.removeMessage();
        };

        return () => (
            <VSnackbarQueue
                modelValue={queue.value}
                onUpdate:modelValue={onUpdate}
                {...defaults.value}
                closable
                {...attrs}
                v-slots={{
                    // VSnackbar styles the buttons in its actions slot.
                    actions: ({ props }: { props: Record<string, unknown> }) => (
                        <VBtn {...props}>
                            {messageStore.items.length
                                ? `${locale.next}(${messageStore.items.length})`
                                : text("close")}
                        </VBtn>
                    ),
                    ...slots
                }}
            />
        );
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
