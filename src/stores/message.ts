import { ref } from "vue";
import { defineStore } from "pinia";

/** The messages waiting to be shown, as VSnackbarQueue takes them. */
export const useMessageStore = defineStore("message_lib", () => ({
    items: ref<{ text: string; color: string }[]>([])
}));
