import { useListStore } from "../stores/list";

// A union of [key, value] pairs, so the value is checked against its own key's type.
type KeyValueArgs<TItem> = {
    [K in keyof TItem & string]: [key: K, value: TItem[K]];
}[keyof TItem & string];

/**
 * Controls the `VqDataTable` or `VqList` with this `id`, from anywhere in the app:
 *
 * - `reload()` refetches; a table stays on its page
 * - `reset()` refetches from the first page
 * - `updateItem(itemId, row)` replaces a loaded row, `updateItem(itemId, key, value)` sets
 *   one of its keys, and `removeItem(itemId)` removes it, all without refetching
 *
 * Rows are matched by the table or list's `item-value`, else by their `id` key. Pass the
 * row type to have keys suggested and values checked: `useVqListControls<User>("users")`.
 *
 * @example
 * const users = useVqListControls<User>("users");
 * users.updateItem(user.id, "status", "active");
 * users.reload();
 */
export const useVqListControls = <TItem = any>(id: string) => {
    const store = useListStore();

    function updateItem(itemId: string | number, row: TItem): void;
    function updateItem(itemId: string | number, ...keyValue: KeyValueArgs<TItem>): void;
    function updateItem(itemId: string | number, ...args: unknown[]) {
        const key = args.length > 1 ? (args[0] as string) : undefined;
        store.withId(id).forEach((list) => list.updateItem(itemId, args.at(-1), key));
    }

    return {
        reload: () => store.withId(id).forEach((list) => list.reload()),
        reset: () => store.withId(id).forEach((list) => list.reset()),
        updateItem,
        removeItem: (itemId: string | number) =>
            store.withId(id).forEach((list) => list.removeItem(itemId))
    };
};
