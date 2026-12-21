import { readItemKey } from "./itemValue";

/**
 * Internal — `selection` without the rows whose `itemValue` key is one of `itemIds`. A
 * selection holds item values, or whole rows with `return-object`. Ids match loosely, so a
 * route's `"7"` removes the row with id `7`.
 */
export const withoutIds = (
    selection: readonly unknown[],
    itemIds: readonly (string | number)[],
    itemValue: unknown
): unknown[] => {
    const removed = new Set(itemIds.map(String));
    return selection.filter((value) => {
        const id =
            typeof value === "object" && value !== null
                ? readItemKey(value, itemValue ?? "id")
                : value;
        return !removed.has(String(id));
    });
};
