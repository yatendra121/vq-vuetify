import { reactive } from "vue";
import { useListDataStore, type List } from "../stores/list";
import { useListFilterStore } from "../stores/listFilter";

/** Internal — reads and changes the loaded rows of the list stored under `key`. */
export const useListRepository = (key: string) => {
    // Resolve per-app state lazily so it is not shared across SSR requests.
    const allList = useListDataStore().lists;

    const createNewList = <T>(): List<T> => {
        const objData = reactive<List<T>>({
            items: [],
            totalItems: 0,
            finished: false,
            loading: false
        });

        allList[key] = objData;

        return allList[key];
    };

    const removeList = () => {
        delete allList[key];
    };

    /** The list stored under `key`, created when there is none. */
    const collectListValues = <T>(): List<T> => {
        return allList[key] ?? createNewList<T>();
    };

    const getItemIndex = (itemId: string | number) => {
        return (
            allList[key]?.items.findIndex(
                (item: { id?: unknown } | null | undefined) => item?.id === itemId
            ) ?? -1
        );
    };

    /** Replaces the row with `itemId`, or only its `itemKey` when given. */
    const updateListItemValue = (itemId: string | number, value: unknown, itemKey?: string) => {
        const itemIndex = getItemIndex(itemId);
        if (itemIndex >= 0) {
            if (typeof itemKey === "string") allList[key].items[itemIndex][itemKey] = value;
            else allList[key].items[itemIndex] = value;
        } else console.error("Item id not exist");
    };

    const deleteListItemValue = (itemId: string | number) => {
        const itemIndex = getItemIndex(itemId);

        if (itemIndex >= 0) {
            allList[key]?.items.splice(itemIndex, 1);
            allList[key].totalItems = (allList[key]?.totalItems ?? 0) - 1;
        } else console.error("Item id not exist");
    };

    return {
        removeList,
        collectListValues,
        updateListItemValue,
        deleteListItemValue
    };
};

// A union of [key, value] pairs, so the value is checked against its own key's type.
export type KeyValueArgs<TItem> = {
    [K in keyof TItem & string]: [key: K, value: TItem[K]];
}[keyof TItem & string];

/**
 * @deprecated Use `useVqListControls<TItem>(id).updateItem(itemId, key, value)`.
 *
 * Sets one key of a loaded row in the `VqDataTable` or `VqList` with `id`, without
 * refetching. Logs an error if no row has that `id`.
 *
 * Pass the row type to have `key` suggested and `value` checked against it.
 *
 * @example
 * updateItemKeyValue<User>("users", user.id, "status", "active");
 */
export const updateItemKeyValue = <TItem = any>(
    filterListId: string,
    itemId: string | number,
    ...[key, value]: KeyValueArgs<TItem>
) => {
    const { updateListItemValue } = useListRepository(filterListId + "_filter");
    updateListItemValue(itemId, value, key);
};

/**
 * @deprecated Use `useVqListControls<TItem>(id).updateItem(itemId, row)`.
 *
 * Replaces a loaded row in the `VqDataTable` or `VqList` with `id`, without
 * refetching. Logs an error if no row has that `id`.
 *
 * Pass the row type to have `value` checked against it: `updateItemValue<User>(...)`.
 */
export const updateItemValue = <TItem = any>(
    filterListId: string,
    itemId: string | number,
    value: TItem
) => {
    const { updateListItemValue } = useListRepository(filterListId + "_filter");
    updateListItemValue(itemId, value);
};

/**
 * @deprecated Use `useVqListControls(id).removeItem(itemId)`.
 *
 * Removes a loaded row from the `VqDataTable` or `VqList` with `id`, without
 * refetching. Logs an error if no row has that `id`.
 */
export const deleteItemValue = (filterListId: string, itemId: string | number) => {
    const key = filterListId + "_filter";
    useListRepository(key).deleteListItemValue(itemId);
    const store = useListFilterStore();
    store.ensureFilter(key);
    store.markRemoved(key, itemId);
};
