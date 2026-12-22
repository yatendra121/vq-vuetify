import { objectToQueryString } from "@qnx/composables";

/**
 * Internal — `url` with `params` as its query, after the one it may already have:
 * `users?role=admin` becomes `users?role=admin&page=1`. `0`, `false` and Dates (as ISO
 * strings) are sent; empty values (`null`, `undefined`, `""`, an invalid Date) are left out,
 * as `objectToQueryString` does.
 */
export const withQuery = (url: string, params: object) => {
    const query = objectToQueryString(params);
    return query ? `${url}${url.includes("?") ? "&" : "?"}${query}` : url;
};
