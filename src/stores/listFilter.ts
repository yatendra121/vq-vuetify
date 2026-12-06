import { defineStore } from "pinia";

type Values = Record<string, any>;

/** The filter state of one VqDataTable / VqList, keyed by `<id>_filter`. */
export interface ListFilter {
    /** The VqTableFilter's values; undefined while no filter is mounted. */
    values?: Values;
    /** Set by `reload()`; the list refetches and clears it. */
    reloadRequired: boolean;
    /** Set by `reset()`; the list goes back to its first page and clears it. */
    resetRequired: boolean;
}

export const useListFilterStore = defineStore("form_filter_values_lib", {
    state: () => ({ filters: {} as Record<string, ListFilter> }),
    actions: {
        addFilter(key: string, values: Values) {
            this.filters[key] = { values, reloadRequired: false, resetRequired: false };
        },
        /** Creates a value-less entry, so reload()/reset() work without a VqTableFilter. */
        ensureFilter(key: string) {
            this.filters[key] ??= { reloadRequired: false, resetRequired: false };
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
        setResetValue(key: string, val: boolean) {
            if (this.filters[key]) this.filters[key].resetRequired = val;
        }
    }
});
