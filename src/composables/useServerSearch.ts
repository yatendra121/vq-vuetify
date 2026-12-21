import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { booleanAttr } from "./useVqField";
import { isSameData } from "../utils/equal";
import { readItemKey } from "../utils/itemValue";

interface UseServerSearchOptions {
    enabled: () => boolean;
    /** Delay in ms before `onSearch` runs; `0` runs it straight away. */
    delay: () => number;
    /** The field's value: an `item-value`, an item with `return-object`, or an array of them. */
    value: () => unknown;
    /** The options the server sent last. */
    options: () => unknown[];
    /** Options the app gave, such as those of saved values. */
    givenItems: () => unknown[];
    /** A VAutocomplete prop the app set, by either spelling. */
    attr: (name: string, kebab: string) => unknown;
    /** The text to search for changed; `params()` has it. */
    onSearch: () => void;
}

/**
 * Internal — `server-search` of VqAutocomplete: sends the typed text to the server, and
 * keeps the selected options, whose titles VAutocomplete reads from its `items`, when the
 * server's answer doesn't have them.
 */
export const useServerSearch = (options: UseServerSearchOptions) => {
    const { attr } = options;
    const flag = (name: string, kebab: string) =>
        !!booleanAttr({ [name]: attr(name, kebab) }, name);

    // As VAutocomplete reads them: an item without a value is its title, or itself.
    const titleOf = (item: unknown) =>
        readItemKey(item, attr("itemTitle", "item-title") ?? "title") ?? item;
    const valueOf = (item: unknown) =>
        readItemKey(item, attr("itemValue", "item-value") ?? "value") ?? titleOf(item);

    const values = () => {
        const value = options.value();
        return Array.isArray(value) ? value : value == null ? [] : [value];
    };

    const selected = shallowRef<unknown[]>([]);
    // Sync: read from the current options before the next answer replaces them.
    watch(
        [options.enabled, options.value, options.options, options.givenItems],
        () => {
            if (!options.enabled()) {
                selected.value = [];
                return;
            }
            const known = [...options.options(), ...options.givenItems(), ...selected.value];
            const returnObject = flag("returnObject", "return-object");
            selected.value = values().flatMap((value) => {
                const wanted = returnObject ? valueOf(value) : value;
                const item = known.find((option) => isSameData(valueOf(option), wanted));
                return item === undefined ? (returnObject ? [value] : []) : [item];
            });
        },
        { immediate: true, flush: "sync" }
    );
    /** The selected options that aren't among the server's. */
    const unlisted = computed(() =>
        selected.value.filter((item) => !options.options().includes(item))
    );

    // VAutocomplete also puts the selected title in its input, which is not a search.
    const shownTitle = () => {
        const [value] = values();
        if (value === undefined || flag("multiple", "multiple")) return "";
        return String(selected.value.length ? titleOf(selected.value[0]) : value);
    };
    const typed = ref<string | null>("");
    // From the selection too: picking the option whose title was typed ends the search.
    const query = computed(() => (typed.value === shownTitle() ? "" : typed.value || ""));

    let timer: ReturnType<typeof setTimeout> | undefined;
    onBeforeUnmount(() => clearTimeout(timer));
    // Post: a title that arrives for a saved value is in the input by then.
    watch(
        query,
        () => {
            clearTimeout(timer);
            const delay = options.delay();
            if (delay > 0) timer = setTimeout(options.onSearch, delay);
            else options.onSearch();
        },
        { flush: "post" }
    );

    return {
        unlisted: () => unlisted.value,
        /** The query value of the request. */
        params: () => (query.value ? { search: query.value } : {}),
        /** VAutocomplete's props. */
        bindings: (): Record<string, unknown> =>
            options.enabled()
                ? {
                      "onUpdate:search": (value: string | null) => (typed.value = value),
                      // The server chose its options; only the added ones aren't matches.
                      customFilter: (_value: string, _query: string, item?: { raw: unknown }) =>
                          !unlisted.value.includes(item?.raw)
                  }
                : {}
    };
};
