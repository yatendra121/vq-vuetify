import { describe, expect, it } from "vitest";
import { buildListQuery } from "../query";

describe("buildListQuery", () => {
    it("keeps 0 and false", () => {
        const query = decodeURIComponent(buildListQuery({ status: 0, active: false, page: 1 }));
        expect(query).toContain("status=0");
        expect(query).toContain("active=false");
        expect(query).toContain("page=1");
    });

    it("keeps falsy values nested in arrays and objects", () => {
        const query = decodeURIComponent(buildListQuery({ ids: [0, 1], range: { min: 0 } }));
        expect(query).toContain("ids[0]=0");
        expect(query).toContain("range[min]=0");
    });

    it("sends Date filters as ISO strings", () => {
        const date = new Date("2024-01-15T10:00:00.000Z");
        const query = decodeURIComponent(buildListQuery({ from: date, range: { to: date } }));
        expect(query).toContain("from=2024-01-15T10:00:00.000Z");
        expect(query).toContain("range[to]=2024-01-15T10:00:00.000Z");
    });

    it("leaves out empty values and an invalid Date", () => {
        expect(
            buildListQuery({ search: undefined, name: "", status: null, from: new Date("nope"), page: 1 })
        ).toBe("page=1");
    });
});
