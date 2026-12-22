import { objectToQueryString } from "@qnx/composables";

/**
 * Internal — builds the query string a list, a table or a GET form sends. `0`, `false` and Dates
 * (as ISO strings) are sent; empty values (`null`, `undefined`, `""`, an invalid Date)
 * are left out, as `objectToQueryString` does.
 */
export const buildListQuery = (params: Record<string, unknown>) => objectToQueryString(params);

/**
 * Internal — `url` with `query` added, after the query it may already have:
 * `users?role=admin` becomes `users?role=admin&page=1`.
 */
export const withQuery = (url: string, query: string) =>
    query ? `${url}${url.includes("?") ? "&" : "?"}${query}` : url;
