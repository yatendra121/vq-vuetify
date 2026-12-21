const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    if (typeof value !== "object" || value === null) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
};

/**
 * Internal — a copy of form values that later edits don't change: plain objects and arrays
 * are copied, anything else (a Date, a File) is kept.
 */
export const copyData = <T>(value: T): T => {
    if (Array.isArray(value)) return value.map(copyData) as T;
    if (!isPlainObject(value)) return value;
    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, copyData(item)])
    ) as T;
};

/**
 * Internal — whether two form values hold the same data: plain objects and arrays by
 * content, Dates by time, anything else (a File, a class instance) by identity.
 */
export const isSameData = (a: unknown, b: unknown): boolean => {
    if (Object.is(a, b)) return true;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((item, index) => isSameData(item, b[index]));
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        const keys = Object.keys(a);
        return (
            keys.length === Object.keys(b).length &&
            keys.every((key) => Object.hasOwn(b, key) && isSameData(a[key], b[key]))
        );
    }
    return false;
};
