import { describe, expect, it } from "vitest";
import { describeAmount } from "./amountHint";

/** Intl sépare les milliers et le symbole par des espaces insécables : on les normalise pour comparer. */
const normalizeSpaces = (text: string) => text.replace(/[\u00A0\u202F]/g, " ");

describe("describeAmount", () => {
    it("ne dit rien pour un montant nul", () => {
        expect(describeAmount(0)).toBeNull();
    });

    it("présente un montant négatif comme une dépense, sans signe", () => {
        const hint = describeAmount(-50);
        expect(hint?.tone).toBe("debit");
        expect(normalizeSpaces(hint!.text)).toBe("Dépense de 50,00 €");
    });

    it("présente un montant positif comme une recette", () => {
        const hint = describeAmount(1234.5);
        expect(hint?.tone).toBe("credit");
        expect(normalizeSpaces(hint!.text)).toBe("Recette de 1 234,50 €");
    });
});
