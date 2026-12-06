import { describe, expect, it } from "vitest";
import { formatDate, parseDate } from "../date";

describe("parseDate", () => {
    it("reads a calendar day as local midnight of that day", () => {
        expect(parseDate("2024-01-15")).toEqual(new Date(2024, 0, 15));
        expect(parseDate("2024-01-15T00:00:00.000000Z")).toEqual(new Date(2024, 0, 15));
    });

    it("rejects a day that doesn't exist instead of rolling it over", () => {
        expect(parseDate("2024-02-30")).toBeUndefined();
        expect(parseDate("2023-02-29")).toBeUndefined();
        expect(parseDate("2024-13-01")).toBeUndefined();
        expect(parseDate("2024-00-10")).toBeUndefined();
        expect(parseDate("2024-02-29")).toEqual(new Date(2024, 1, 29));
    });

    it("keeps years before 100, which the Date constructor reads as 19xx", () => {
        expect(parseDate("0050-06-01")?.getFullYear()).toBe(50);
    });

    it("reads nothing from an invalid value", () => {
        expect(parseDate("")).toBeUndefined();
        expect(parseDate("not a date")).toBeUndefined();
        expect(parseDate(new Date(Number.NaN))).toBeUndefined();
    });
});

describe("formatDate", () => {
    it("writes YYYY-MM-DD, with a four-digit year", () => {
        expect(formatDate(new Date(2024, 0, 5))).toBe("2024-01-05");
        const early = new Date(2000, 0, 5);
        early.setFullYear(999);
        expect(formatDate(early)).toBe("0999-01-05");
    });

    it("round-trips with parseDate", () => {
        expect(formatDate(parseDate("0050-06-01")!)).toBe("0050-06-01");
    });
});
