import { defineComponent } from "vue";
import { VSnackbarQueue } from "./VSnackbarQueue";
import { useMessageStore } from "../../store/reactivity/message";
import type { ComponentInstance } from "../../types/component";

/**
 * Renders the messages pushed through `useMessageInstance()`. Mount it once,
 * near the root of the app.
 */
export const VqMessageQueue = defineComponent({
    name: "VqMessageQueue",
    setup() {
        const messageStore = useMessageStore();

        return () => (
            <VSnackbarQueue
                timeout={2500}
                items={messageStore.items}
                onRemove={(id: number) => messageStore.removeMessage(id)}
            />
        );
    }
});

/** The instance a template ref to `VqMessageQueue` holds. */
export type VqMessageQueue = ComponentInstance<typeof VqMessageQueue>;
