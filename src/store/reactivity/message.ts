import { defineStore } from "pinia";

export interface MessageItem {
    id: number;
    message: string;
    color: string;
}

export interface MessageItemWithoutId {
    message: string;
    color: string;
}

export type MessageState = {
    items: MessageItem[];
    id: number;
};

export const useMessageStore = defineStore("message_lib", {
    state: () =>
        ({
            items: [],
            id: 1
        }) as MessageState,
    getters: {
        itemsArray(): MessageItem[] {
            return this.items;
        }
    },
    actions: {
        addMessage(item: MessageItemWithoutId) {
            this.items.push({ id: this.id++, ...item });
        },
        /** Removes the message with `id`; without one, the first (shown) message. */
        removeMessage(id?: number) {
            const index = id === undefined ? 0 : this.items.findIndex((item) => item.id === id);
            if (index >= 0) this.items.splice(index, 1);
        }
    }
});
