import { describe, expect, it } from "vitest";
import { findUnmatched } from "./findUnmatched";

const isWithinTwo = (a: number, b: number): boolean => Math.abs(a - b) <= 2;

describe("findUnmatched", () => {
    it("reassigns a candidate needed by a later item", () => {
        // 8 prendrait 9, seul candidat possible pour 10.
        expect(findUnmatched([8, 10], [9, 6], isWithinTwo)).toEqual([]);
    });

    it("uses each candidate only once", () => {
        expect(findUnmatched([8, 9], [8], isWithinTwo)).toEqual([9]);
    });

    it("returns every item when nothing matches", () => {
        expect(findUnmatched([1, 2], [], isWithinTwo)).toEqual([1, 2]);
    });
});
