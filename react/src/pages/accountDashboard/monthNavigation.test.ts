import { describe, expect, it } from "vitest";
import { formatMonthLabel, isSameMonth, shiftMonth } from "./monthNavigation";

describe("monthNavigation", () => {
    it("passe du 31 janvier à février, sans sauter à mars", () => {
        const february = shiftMonth(new Date(2026, 0, 31), 1);
        expect([february.getFullYear(), february.getMonth()]).toEqual([2026, 1]);
    });

    it("change d'année en reculant depuis janvier", () => {
        const december = shiftMonth(new Date(2026, 0, 15), -1);
        expect([december.getFullYear(), december.getMonth()]).toEqual([2025, 11]);
    });

    it("compare le mois et l'année, pas le jour", () => {
        expect(isSameMonth(new Date(2026, 10, 1), new Date(2026, 10, 30))).toBe(true);
        expect(isSameMonth(new Date(2026, 10, 1), new Date(2025, 10, 1))).toBe(false);
    });

    it("formate le mois avec une majuscule", () => {
        expect(formatMonthLabel(new Date(2026, 10, 1))).toBe("Novembre 2026");
    });
});
