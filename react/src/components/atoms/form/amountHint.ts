import { toMonetaryAmount } from "@/utils/NumberUtils";

export interface AmountHint {
    text: string;
    tone: "debit" | "credit";
}

/**
 * Reformule un montant signé pour confirmer le sens saisi : négatif = dépense, positif = recette.
 * Rien à zéro, le montant n'a pas encore de sens.
 */
export function describeAmount(amount: number): AmountHint | null {
    if (amount === 0) {
        return null;
    }

    return amount < 0
        ? { text: `Dépense de ${toMonetaryAmount(-amount)}`, tone: "debit" }
        : { text: `Recette de ${toMonetaryAmount(amount)}`, tone: "credit" };
}
