import { describe, expect, it } from "vitest";
import { detectBudgetInsight } from "./budgetInsightRules";

/** Douze mois de dépenses, sans remboursement. */
const spends = (...amounts: number[]) => amounts.map((debit) => ({ debit, credit: 0 }));

describe("detectBudgetInsight", () => {
    it("flags a poste that spends more than planned most months", () => {
        const months = spends(947, 686, 576, 581, 885, 520, 544, 650, 422, 501, 1263, 316);

        expect(detectBudgetInsight({ plannedMonthly: 511, months })).toBe("overBudget");
    });

    it("flags a poste that spends less than planned most months", () => {
        const months = spends(56, 256, 102, 77, 186, 201, 112, 113, 45, 70, 165, 37);

        expect(detectBudgetInsight({ plannedMonthly: 190, months })).toBe("underBudget");
    });

    it("stays silent when a monthly poste only overshoots on a few months", () => {
        // Total largement au-dessus, mais porté par 3 mois seulement.
        const months = spends(90, 95, 1500, 80, 1400, 90, 85, 1300, 95, 90, 80, 85);

        expect(detectBudgetInsight({ plannedMonthly: 100, months })).toBeNull();
    });

    it("stays silent when a fixed poste follows its budget", () => {
        const months = spends(1301, 1476, 1301, 1174, 1369, 1319, 1327, 1307, 1307, 1389, 1428, 1301);

        expect(detectBudgetInsight({ plannedMonthly: 1370, months })).toBeNull();
    });

    it("judges an occasional poste on its yearly total only", () => {
        const months = spends(0, 0, 983, 27, 154, 129, 70, 0, 15, 85, 0, 0);

        expect(detectBudgetInsight({ plannedMonthly: 20, months })).toBe("overBudget");
        expect(detectBudgetInsight({ plannedMonthly: 120, months })).toBeNull();
    });

    it("flags a budget never spent", () => {
        expect(detectBudgetInsight({ plannedMonthly: 50, months: spends(...Array<number>(12).fill(0)) })).toBe("underBudget");
    });

    it("flags a poste that spends regularly without any budget", () => {
        const months = spends(0, 0, 112, 334, 772, 62, 107, 18, 64, 29, 0, 0);

        expect(detectBudgetInsight({ plannedMonthly: 0, months })).toBe("noBudget");
    });

    it("ignores a one-off expense on a poste without budget", () => {
        const months = spends(0, 0, 0, 7798, 0, 0, 0, 0, 0, 0, 0, 0);

        expect(detectBudgetInsight({ plannedMonthly: 0, months })).toBeNull();
    });

    it("ignores a poste that mostly receives income", () => {
        const months = Array.from({ length: 12 }, () => ({ debit: 1000, credit: 3700 }));

        expect(detectBudgetInsight({ plannedMonthly: 1000, months })).toBeNull();
    });

    it("needs at least six months of history", () => {
        expect(detectBudgetInsight({ plannedMonthly: 0, months: spends(400, 400, 400, 400, 400) })).toBeNull();
    });
});
