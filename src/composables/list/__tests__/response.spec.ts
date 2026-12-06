import { describe, expect, it } from "vitest";
import { readListPage } from "../response";

describe("readListPage", () => {
    it("reads a @qnx/response 1.0 page: data rows and a top-level total", () => {
        expect(readListPage({ data: [{ id: 1 }], total: 5 })).toEqual({
            items: [{ id: 1 }],
            total: 5
        });
    });

    it("reads the nested { data: { data, total } } page", () => {
        expect(readListPage({ data: { data: [{ id: 1 }], total: 5 } })).toEqual({
            items: [{ id: 1 }],
            total: 5
        });
    });

    it("reads a numeric string total", () => {
        expect(readListPage({ data: [], total: "7" }).total).toBe(7);
    });

    it("falls back to the rows' count without a total", () => {
        expect(readListPage({ data: [1, 2] })).toEqual({ items: [1, 2], total: 2 });
    });

    it("reads an unexpected body as an empty page instead of throwing", () => {
        expect(readListPage(undefined)).toEqual({ items: [], total: 0 });
        expect(readListPage("<html>")).toEqual({ items: [], total: 0 });
        expect(readListPage({ data: { rows: [] } })).toEqual({ items: [], total: 0 });
    });
});
