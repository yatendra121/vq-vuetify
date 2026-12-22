import { onScopeDispose, ref, toRaw, watch } from "vue";
import { useListFilter } from "./useListFilter";
import { watchParams } from "./useListFetch";
import { withoutIds } from "../utils/selection";

interface UseListSourceOptions {
    /** The component's props, with the app's defaults applied. */
    props: {
        action: string;
        method?: string;
        params?: Record<string, any>;
        search?: string;
        filterDebounce?: number;
        keepSelection?: boolean;
    };
    filterId: () => string;
    /** The key of a row's id. */
    itemValue: () => unknown;
    /** The prop holding the selection. */
    selection: () => unknown[] | undefined;
    /** The selection changed; emits the prop's `update:` event. */
    onSelect: (value: unknown[]) => void;
    isMounted: () => boolean;
    /** `reload()` was requested through useVqListControls. */
    onReload: () => void;
    reloadFromFirstPage: () => Promise<void>;
}

/**
 * Internal — what VqList and VqDataTable share about which rows they show: the filter,
 * `params` and `search` they send, and the selection. When one of those, the `action` or the
 * `method` changes, the rows are others: it starts from page 1, without the selection.
 */
export const useListSource = (options: UseListSourceOptions) => {
    const { props } = options;

    const selected = ref(options.selection());
    watch(options.selection, (value) => (selected.value = value));
    const select = (value: unknown[]) => {
        selected.value = value;
        options.onSelect(value);
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const clearTimer = () => {
        clearTimeout(timer);
        timer = undefined;
    };
    onScopeDispose(clearTimer);
    const startOver = () => {
        // Whatever starts it over reads the current values, so a waiting change is covered.
        clearTimer();
        if (options.isMounted() && !props.keepSelection && selected.value?.length) select([]);
        return options.reloadFromFirstPage();
    };
    /** For values the user types: waits for `filter-debounce`. */
    const startOverSoon = () => {
        clearTimer();
        const delay = props.filterDebounce ?? 0;
        if (delay > 0) timer = setTimeout(startOver, delay);
        else startOver();
    };

    const { values: filterValues } = useListFilter(options.filterId, {
        onChange: startOverSoon,
        // With a change waiting, the reload would show its rows on the old page.
        onReload: () => (timer === undefined ? options.onReload() : startOver()),
        onReset: startOver,
        onRemoved: (ids) => {
            if (!Array.isArray(selected.value)) return;
            const kept = withoutIds(selected.value, ids, options.itemValue());
            if (kept.length !== selected.value.length) select(kept);
        }
    });

    watch([() => props.action, () => props.method], startOver);
    watchParams(() => props.params, startOver);
    watch(() => props.search, startOverSoon);

    /** The query values of a request, before paging and sorting. */
    const query = (): Record<string, unknown> => ({
        ...toRaw(filterValues.value ?? {}),
        ...props.params,
        ...(props.search ? { search: props.search } : {})
    });

    return { selected, select, query };
};
