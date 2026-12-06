/** One page of a list, read from the response body. */
export interface ListPage<T = unknown> {
    items: T[];
    /** The server's total, or undefined when the response has none. */
    total: number | undefined;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const toCount = (value: unknown) => {
    const count = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    return typeof count === "number" && !Number.isNaN(count) ? count : undefined;
};

/**
 * Internal — reads the rows and total VqList / VqDataTable / VqAutocomplete get. Both
 * shapes are accepted:
 * - `{ data: Row[], total }`, as `@qnx/response` 1.0 sends a page (`total` added with
 *   `setAdditional`)
 * - `{ data: { data: Row[], total } }`, the shape earlier versions documented
 *
 * Rows that aren't an array read as none; a missing total reads as `undefined`.
 */
export const readListPage = <T = unknown>(body: unknown): ListPage<T> => {
    const data = isRecord(body) ? body.data : undefined;
    const nested = isRecord(data) && !Array.isArray(data) ? data : undefined;
    const rows = Array.isArray(data) ? data : nested?.data;
    const items = (Array.isArray(rows) ? rows : []) as T[];
    const total = (isRecord(body) ? toCount(body.total) : undefined) ?? toCount(nested?.total);
    return { items, total };
};
