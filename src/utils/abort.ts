/**
 * Internal — an aborted request rejects with a CanceledError. That is expected (a newer
 * request superseded it, or the component unmounted) and must not surface as an error.
 */
export const isAbortError = (e: unknown) =>
    (e as { name?: string } | null)?.name === "CanceledError";
