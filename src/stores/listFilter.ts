import { defineStore } from "pinia";

type Values = Record<string, unknown>;

/** The filter state of one VqDataTable / VqList, keyed by `<id>_filter`. */
export interface ListFilter {
    /** The VqTableFilter's values; undefined while no filter is mounted. */
    values?: Values;
    /** Set by `reload()`; the list refetches and clears it. */
    reloadRequired: boolean;
    /** Set by `reset()`; the list goes back to its first page and clears it. */
    resetRequired: boolean;
    /** Ids of rows deleted or removed; the list drops them from its selection and clears this. */
    removedIds: (string | number)[];
}

export const useListFilterStore = /* @__PURE__ */ defineStore("form_filter_values_lib", {
    state: () => ({ filters: {} as Record<string, ListFilter> }),
    actions: {
        addFilter(key: string, values: Values) {
            // A list may already have marked rows removed on its own entry.
            const removedIds = this.filters[key]?.removedIds ?? [];
            this.filters[key] = { values, reloadRequired: false, resetRequired: false, removedIds };
        },
        /** Creates a value-less entry, so reload()/reset() work without a VqTableFilter. */
        ensureFilter(key: string) {
            this.filters[key] ??= { reloadRequired: false, resetRequired: false, removedIds: [] };
        },
        removeFilter(key: string) {
            delete this.filters[key];
        },
        updateValues(key: string, values: Values) {
            if (this.filters[key]) this.filters[key].values = values;
        },
        setReloadValue(key: string, val: boolean) {
            if (this.filters[key]) this.filters[key].reloadRequired = val;
        },
        /** Tells the list with this key that a row is gone, so it drops it from its selection. */
        markRemoved(key: string, itemId: string | number) {
            this.filters[key]?.removedIds.push(itemId);
        },
        setResetValue(key: string, val: boolean) {
            if (this.filters[key]) this.filters[key].resetRequired = val;
        }
    }
});
