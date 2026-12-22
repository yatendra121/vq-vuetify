import { onBeforeUnmount, reactive, watch } from "vue";
import { useListDataStore, type List } from "../stores/list";
import { readItemKey } from "../utils/itemValue";

// How many mounted lists use each stored list, so the one that unmounts last removes it.
const users = new WeakMap<object, number>();
// The `item-value` of the mounted list that shows each stored list. Not in the store: it
// can be a function, which a server-rendered state can't carry.
const itemValues = new WeakMap<object, () => unknown>();

/**
 * Internal — the rows of a VqList / VqDataTable, stored under the key `getKey()` returns so
 * `useVqListControls` reaches them. An entry already there is used, such as one the server
 * rendered. A new key moves the rows to it, and the entry is removed once no mounted list
 * uses it: a list that replaces another with the same id (a keyed swap, a transition) keeps
 * the rows the old one leaves behind as it unmounts. `getItemValue()` is the list's
 * `item-value`, which finds its rows by id.
 */
export const useStoredList = <T>(
    getKey: () => string,
    getItemValue: () => unknown
): List<T> => {
    const lists = useListDataStore().lists;
    const list: List<T> =
        lists[getKey()] ??
        (lists[getKey()] = reactive<List<T>>({
            items: [],
            totalItems: 0,
            finished: false,
            loading: false
        }) as List<T>);
    users.set(list, (users.get(list) ?? 0) + 1);
    itemValues.set(list, getItemValue);

    watch(getKey, (key, oldKey) => {
        if (lists[oldKey] === list) delete lists[oldKey];
        lists[key] = list;
    });
    onBeforeUnmount(() => {
        const count = users.get(list)! - 1;
        users.set(list, count);
        if (count === 0 && lists[getKey()] === list) delete lists[getKey()];
    });
    return list;
};

/** Internal — reads and changes the loaded rows of the list stored under `key`. */
export const useListRepository = (key: string) => {
    // Resolve per-app state lazily so it is not shared across SSR requests.
    const allList = useListDataStore().lists;

    // Ids match loosely, as a selection's do: a route's `"7"` finds the row with id `7`.
    const notFound = (itemId: string | number) =>
        console.error(
            `[@qnx/vuetify] No loaded row has id "${itemId}" in the list "${key.replace(/_filter$/, "")}".`
        );

    const itemValue = () => itemValues.get(allList[key] ?? {})?.();

    // By the list's `item-value` first, then by `id`, which always worked and still does
    // for a list whose `item-value` is another key.
    const getItemIndex = (itemId: string | number) => {
        const wanted = String(itemId);
        const items: unknown[] = allList[key]?.items ?? [];
        const findBy = (itemKey: unknown) =>
            items.findIndex((item) => {
                const value = readItemKey(item, itemKey);
                return value != null && String(value) === wanted;
            });
        const index = findBy(itemValue());
        return index >= 0 ? index : findBy("id");
    };

    /** Replaces the row with `itemId`, or only its `itemKey` when given. */
    const updateListItemValue = (itemId: string | number, value: unknown, itemKey?: string) => {
        const itemIndex = getItemIndex(itemId);
        if (itemIndex >= 0) {
            if (typeof itemKey === "string") allList[key].items[itemIndex][itemKey] = value;
            else allList[key].items[itemIndex] = value;
        } else notFound(itemId);
    };

    /** Removes the row with `itemId`. Returns the value a selection holds for it. */
    const deleteListItemValue = (itemId: string | number): string | number => {
        const itemIndex = getItemIndex(itemId);
        if (itemIndex < 0) {
            notFound(itemId);
            return itemId;
        }
        // A row was found, so the list is there.
        const [row] = allList[key].items.splice(itemIndex, 1);
        allList[key].totalItems -= 1;
        return (readItemKey(row, itemValue()) as string | number | undefined) ?? itemId;
    };

    return {
        updateListItemValue,
        deleteListItemValue
    };
};
