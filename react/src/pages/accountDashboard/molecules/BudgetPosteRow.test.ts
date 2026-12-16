import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BudgetPosteRow from "./BudgetPosteRow";

describe("BudgetPosteRow", () => {
    function renderRow(actualAmount: number, budgetAmount = 45): string {
        return renderToStaticMarkup(
            createElement(BudgetPosteRow, { row: {
                posteId: 1,
                posteLabel: "Assurance",
                posteColor: "#123456",
                budgetAmount,
                actualAmount,
            } })
        );
    }

    it.each([44.10, 45, 47.25])("ne signale pas %.2f € pour un budget de 45 €", (actualAmount) => {
        const html = renderRow(actualAmount);

        expect(html).not.toContain("text-error");
        expect(html).not.toContain("pi-exclamation-triangle");
    });

    it("signale un dépassement strictement supérieur à 5 %", () => {
        const html = renderRow(47.26);

        expect(html).toContain("text-error");
        expect(html).toContain("Dépassement du budget de plus de 5 %");
        expect(html).toContain("105.0%");
    });

    it("ne signale pas de dépassement sans budget alloué", () => {
        const html = renderRow(10, 0);

        expect(html).not.toContain("text-error");
        expect(html).not.toContain("pi-exclamation-triangle");
    });
});
