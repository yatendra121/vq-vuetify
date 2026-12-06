import { computed, onBeforeUnmount, onScopeDispose, watch } from "vue";
import { useListFilterStore } from "../stores/listFilter";
import { buildListQuery } from "../utils/query";

interface UseListFilterOptions {
    /** Filter values changed. */
    onChange: () => void;
    /** `reload()` was requested through useFormFilterRepository. */
    onReload: () => void;
    /** `reset()` was requested through useFormFilterRepository. */
    onReset: () => void;
    /** Delay in ms before `onChange` runs; `0` runs it straight away. */
    debounce: () => number;
    /** Rows with these ids were deleted or removed. */
    onRemoved: (itemIds: (string | number)[]) => void;
}

/**
 * Internal — wires VqList / VqDataTable to the filter store: current filter
 * values, reload/reset requests, and filter changes. `getFilterId()` is read again when
 * it changes (the list's `id` changed): the list then follows that id's filter.
 */
export const useListFilter = (getFilterId: () => string, options: UseListFilterOptions) => {
    const store = useListFilterStore();
    const entry = () => store.filters[getFilterId()];
    // Only drop an entry this list created; a mounted filter still owns its own.
    const release = (filterId: string) => {
        if (store.filters[filterId]?.values === undefined) store.removeFilter(filterId);
    };

    // reload()/reset() are flags on the store entry, so the entry has to exist
    // even when no VqTableFilter is mounted for this list.
    store.ensureFilter(getFilterId());
    const stopKeepingEntry = watch(
        entry,
        (filter) => {
            if (!filter) store.ensureFilter(getFilterId());
        },
        { flush: "sync" }
    );
    watch(getFilterId, (_filterId, oldFilterId) => release(oldFilterId), { flush: "sync" });

    const values = computed(() => entry()?.values);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const clearTimer = () => clearTimeout(timer);

    watch(
        () => entry()?.reloadRequired,
        (required) => {
            if (!required) return;
            store.setReloadValue(getFilterId(), false);
            // The reload fetches the current filter values, so a pending change is covered.
            clearTimer();
            options.onReload();
        }
    );

    watch(
        () => entry()?.resetRequired,
        (required) => {
            if (!required) return;
            store.setResetValue(getFilterId(), false);
            clearTimer();
            options.onReset();
        }
    );

    watch(
        () => entry()?.removedIds.length,
        (count) => {
            const filter = entry();
            if (!count || !filter) return;
            const ids = filter.removedIds.splice(0);
            options.onRemoved(ids);
        }
    );

    watch(
        values,
        (newVal, oldVal) => {
            if (oldVal === undefined) {
                // A filter placed after the list registers once the list has already
                // asked for its first page. Refetch only if its values change the query.
                if (newVal && buildListQuery(newVal)) {
                    clearTimer();
                    options.onChange();
                }
                return;
            }
            clearTimer();
            const delay = options.debounce();
            if (delay > 0) timer = setTimeout(options.onChange, delay);
            else options.onChange();
        },
        { deep: true }
    );

    onScopeDispose(clearTimer);

    onBeforeUnmount(() => {
        stopKeepingEntry();
        release(getFilterId());
    });

    return { values };
};
