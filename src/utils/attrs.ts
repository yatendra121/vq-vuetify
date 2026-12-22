import { camelize } from "vue";

/** Internal — `attrs` with camelCase keys: a template passes `close-text` as it is written. */
export const camelizeKeys = (attrs: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(attrs).map(([key, value]) => [camelize(key), value]));

/** Internal — `closeText` as `close-text`. */
export const hyphenate = (name: string) => name.replace(/\B([A-Z])/g, "-$1").toLowerCase();
