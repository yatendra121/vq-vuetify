import { useListFilterStore } from "../stores/listFilter";
import { useListRepository, type KeyValueArgs } from "./useListItems";

/**
 * Controls the `VqDataTable` or `VqList` with this `id`, from anywhere in the app:
 *
 * - `reload()` refetches; a table stays on its page
 * - `reset()` refetches from the first page
 * - `updateItem(itemId, row)` replaces a loaded row, `updateItem(itemId, key, value)` sets
 *   one of its keys, and `removeItem(itemId)` removes it, all without refetching
 *
 * Rows are matched by the table or list's `item-value`, else by their `id` key. Pass the row type to have keys suggested and values
 * checked: `useVqListControls<User>("users")`.
 *
 * @example
 * const users = useVqListControls<User>("users");
 * users.updateItem(user.id, "status", "active");
 * users.reload();
 */
export const useVqListControls = <TItem = any>(id: string) => {
    const filterKey = `${id}_filter`;
    const store = useListFilterStore();
    const rows = useListRepository(filterKey);

    function updateItem(itemId: string | number, row: TItem): void;
    function updateItem(itemId: string | number, ...keyValue: KeyValueArgs<TItem>): void;
    function updateItem(itemId: string | number, ...args: unknown[]) {
        if (args.length >= 2) rows.updateListItemValue(itemId, args[1], args[0] as string);
        else rows.updateListItemValue(itemId, args[0]);
    }

    return {
        reload: () => store.setReloadValue(filterKey, true),
        reset: () => store.setResetValue(filterKey, true),
        updateItem,
        removeItem: (itemId: string | number) => {
            const selectedAs = rows.deleteListItemValue(itemId);
            store.ensureFilter(filterKey);
            store.markRemoved(filterKey, selectedAs);
        }
    };
};

/**
 * `reload` and `reset` for the list whose filter key is `formKey` (`${id}_filter`).
 *
 * @deprecated Use `useVqListControls(id)`, which takes the `id` itself.
 */
export const useFormFilterRepository = (formKey: string) => {
    const store = useListFilterStore();
    return {
        reload: () => store.setReloadValue(formKey, true),
        reset: () => store.setResetValue(formKey, true)
    };
};
