// Reads `path` ("address.city", "tags.*.id") from `item`; `*` maps over an array.
const resolveSchemaPath = (item: unknown, segments: string[]): unknown => {
    let current = item;
    for (const [index, segment] of segments.entries()) {
        if (segment === "*") {
            if (!Array.isArray(current)) return undefined;
            const rest = segments.slice(index + 1);
            return current.map((element) => resolveSchemaPath(element, rest));
        }
        current = (current as Record<string, unknown> | null | undefined)?.[segment];
    }
    return current;
};

/**
 * Internal — VqForm's `values-schema`: returns `values` with each schema key set to the
 * value at its path, e.g. `{ city: "address.city" }` or `{ tagIds: "tags.*.id" }`.
 */
export const applyValuesSchema = <T extends object | null | undefined>(
    values: T,
    schema: Record<string, string> | undefined
): T => {
    if (!values || !schema) return values;
    const mapped: Record<string, unknown> = {};
    for (const [key, path] of Object.entries(schema)) {
        mapped[key] = resolveSchemaPath(values, path.split("."));
    }
    // The schema's keys are the form's own fields, which `T` describes.
    return { ...values, ...mapped };
};
