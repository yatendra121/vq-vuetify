import { computed, defineComponent } from "vue";
import { VBtn, VSnackbarQueue } from "vuetify/components";
import { useMessageStore } from "../../store/reactivity/message";
import { useVqLocale } from "../../config/locale";
import type { ComponentInstance } from "../../types/component";

/**
 * Renders the messages pushed through `useMessageInstance()`, one at a time, with
 * Vuetify's `VSnackbarQueue`. Mount it once, near the root of the app.
 */
export const VqMessageQueue = defineComponent({
    name: "VqMessageQueue",
    setup() {
        const messageStore = useMessageStore();
        const locale = useVqLocale();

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
                timeout={2500}
                location="top center"
                transition="scale-transition"
                closable
                v-slots={{
                    actions: ({ props }: { props: Record<string, unknown> }) => (
                        <VBtn color="white" variant="text" {...props}>
                            {messageStore.items.length
                                ? `${locale.next}(${messageStore.items.length})`
                                : locale.close}
                        </VBtn>
                    )
                }}
            />
        );
    }
});

/** The instance a template ref to `VqMessageQueue` holds. */
export type VqMessageQueue = ComponentInstance<typeof VqMessageQueue>;
