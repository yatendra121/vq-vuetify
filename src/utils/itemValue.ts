/**
 * Internal — what Vuetify's `item-value` or `item-title` picks from `item`: a key, a path
 * (`"meta.id"`) or a function. `undefined` for an item that isn't an object.
 */
export const readItemKey = (item: unknown, key: unknown): unknown => {
    if (typeof item !== "object" || item === null) return undefined;
    if (typeof key === "function") return key(item);
    if (typeof key !== "string") return undefined;
    if (key in item) return (item as Record<string, unknown>)[key];
    return key
        .split(".")
        .reduce<unknown>((value, part) => (value as Record<string, unknown> | null)?.[part], item);
};
