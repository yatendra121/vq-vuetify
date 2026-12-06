import { describe, expect, it } from "vitest";
import { readListPage } from "../listPage";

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

    it("reads a missing total as undefined", () => {
        expect(readListPage({ data: [1, 2] })).toEqual({ items: [1, 2], total: undefined });
    });

    it("reads an unexpected body as an empty page instead of throwing", () => {
        expect(readListPage(undefined)).toEqual({ items: [], total: undefined });
        expect(readListPage("<html>")).toEqual({ items: [], total: undefined });
        expect(readListPage({ data: { rows: [] } })).toEqual({ items: [], total: undefined });
    });
});
