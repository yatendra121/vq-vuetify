import { describe, expect, it } from "vitest";
import { reactive } from "vue";
import { isSameData } from "../equal";

describe("isSameData", () => {
    it("compares plain objects and arrays by content", () => {
        expect(isSameData({ a: 1, b: [1, { c: "x" }] }, { a: 1, b: [1, { c: "x" }] })).toBe(true);
        expect(isSameData({ a: 1 }, { a: 2 })).toBe(false);
        expect(isSameData({ a: 1 }, { a: 1, b: undefined })).toBe(false);
        expect(isSameData({ a: undefined }, { b: undefined })).toBe(false);
        expect(isSameData([1, 2], [1, 2, 3])).toBe(false);
        expect(isSameData([1, 2], [2, 1])).toBe(false);
    });

    it("compares a reactive object with a plain one by content", () => {
        expect(isSameData(reactive({ a: [1] }), { a: [1] })).toBe(true);
    });

    it("compares Dates by time, and other objects by identity", () => {
        expect(isSameData(new Date(5), new Date(5))).toBe(true);
        expect(isSameData(new Date(5), new Date(6))).toBe(false);
        const file = new File(["a"], "a.txt");
        expect(isSameData({ f: file }, { f: file })).toBe(true);
        expect(isSameData({ f: file }, { f: new File(["a"], "a.txt") })).toBe(false);
    });

    it("tells undefined, null and an object apart", () => {
        expect(isSameData(undefined, undefined)).toBe(true);
        expect(isSameData(undefined, {})).toBe(false);
        expect(isSameData(null, {})).toBe(false);
        expect(isSameData(NaN, NaN)).toBe(true);
    });
});
