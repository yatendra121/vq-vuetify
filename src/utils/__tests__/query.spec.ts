import { describe, expect, it } from "vitest";
import { withQuery } from "../query";

describe("withQuery", () => {
    it("keeps 0 and false", () => {
        const query = decodeURIComponent(withQuery("users", { status: 0, active: false, page: 1 }));
        expect(query).toContain("status=0");
        expect(query).toContain("active=false");
        expect(query).toContain("page=1");
    });

    it("keeps falsy values nested in arrays and objects", () => {
        const query = decodeURIComponent(withQuery("users", { ids: [0, 1], range: { min: 0 } }));
        expect(query).toContain("ids[0]=0");
        expect(query).toContain("range[min]=0");
    });

    it("sends Date filters as ISO strings", () => {
        const date = new Date("2024-01-15T10:00:00.000Z");
        const query = decodeURIComponent(withQuery("users", { from: date, range: { to: date } }));
        expect(query).toContain("from=2024-01-15T10:00:00.000Z");
        expect(query).toContain("range[to]=2024-01-15T10:00:00.000Z");
    });

    it("leaves out empty values and an invalid Date", () => {
        expect(
            withQuery("users", {
                search: undefined,
                name: "",
                status: null,
                from: new Date("nope"),
                page: 1
            })
        ).toBe("users?page=1");
    });

    it("adds to a query the url already has, and nothing when there is nothing to send", () => {
        expect(withQuery("users?role=admin", { page: 1 })).toBe("users?role=admin&page=1");
        expect(withQuery("users", { name: "" })).toBe("users");
    });
});
