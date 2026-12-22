import { markRaw, ref } from "vue";
import { defineStore } from "pinia";

/** What `useVqListControls` and `VqDataTableItemAction` do with a mounted VqList or VqDataTable. */
export interface MountedList {
    readonly id: string;
    reload: () => void;
    reset: () => void;
    /** Replaces the row with this id, or only its `key` when given. */
    updateItem: (itemId: string | number, value: unknown, key?: string) => void;
    removeItem: (itemId: string | number) => void;
    /** Drops a row that is gone from the selection. */
    deselect: (itemId: string | number) => void;
}

/**
 * Links lists and tables to the filters, buttons and `useVqListControls` that name their
 * id. In Pinia, so each app, and each request on a server, has its own.
 */
export const useListStore = /* @__PURE__ */ defineStore("list_data_lib", () => {
    /** The values of every mounted VqTableFilter, by the id of the list it filters. */
    const filters = ref<Record<string, Record<string, unknown>>>({});
    const mounted = markRaw(new Set<MountedList>());

    const withId = (id: string) => {
        const lists = [...mounted].filter((list) => list.id === id);
        // A misspelled `id` would otherwise do nothing, without a word.
        if (!lists.length)
            console.warn(`[@qnx/vuetify] There is no VqDataTable or VqList with the id "${id}".`);
        return lists;
    };

    return { filters, mounted, withId };
});
