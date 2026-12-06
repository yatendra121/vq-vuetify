import { objectToQueryString } from "@qnx/composables";

/**
 * Internal — builds the query string VqList / VqDataTable send. `0`, `false` and Dates
 * (as ISO strings) are sent; empty values (`null`, `undefined`, `""`, an invalid Date)
 * are left out, as `objectToQueryString` does.
 */
export const buildListQuery = (params: Record<string, unknown>) => objectToQueryString(params);
