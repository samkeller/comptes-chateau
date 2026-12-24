import type { BudgetInsightKind } from "@chocosous/shared";

/** En dessous, l'historique est trop court pour en tirer un indice. */
export const MIN_MONTHS_FOR_INSIGHT = 6;
/** Écart minimal, ramené au mois, pour signaler un poste : 300 € sur 12 mois. */
const MIN_GAP_PER_MONTH = 25;
/** Écart minimal relatif au budget de la période. */
const MIN_GAP_RATIO = 0.25;
/** Un poste sans budget n'est signalé que s'il dépense sur au moins autant de mois : écarte un achat isolé. */
const MIN_ACTIVE_MONTHS_WITHOUT_BUDGET = 3;
/** Au-delà de cette part de recettes, le poste n'est pas un poste de dépenses : on ne le juge pas. */
const MAX_CREDIT_SHARE = 0.5;

export interface PosteMonthlyFlows {
    /** Budget de dépenses mensuel du poste. */
    plannedMonthly: number;
    /** Débits et crédits de chaque mois de la période, mois sans opération compris. */
    months: Array<{ debit: number; credit: number }>;
}

/** Dépense nette d'un mois : débits moins remboursements. */
export function netSpend(month: { debit: number; credit: number }): number {
    return month.debit - month.credit;
}

/**
 * Cherche un écart durable entre le budget d'un poste et ses dépenses.
 * Les règles privilégient les indices forts : mieux vaut ne rien dire que suggérer à tort.
 *
 * - L'écart se mesure sur le total de la période, jamais sur un mois donné :
 *   un poste ponctuel (cadeaux, vacances) n'a pas de saison fiable sur un ou deux ans d'historique.
 * - Il doit atteindre 25 % du budget de la période et 25 € par mois.
 * - Pour un poste dépensé presque tous les mois, deux mois sur trois au moins doivent aller
 *   dans le sens de l'écart : un seul gros mois ne suffit pas.
 * - Un poste sans budget est signalé s'il dépense au moins 25 € par mois en moyenne, sur 3 mois au moins.
 */
export function detectBudgetInsight({ plannedMonthly, months }: PosteMonthlyFlows): BudgetInsightKind | null {
    const monthCount = months.length;
    if (monthCount < MIN_MONTHS_FOR_INSIGHT) {
        return null;
    }

    const totalDebit = months.reduce((sum, month) => sum + month.debit, 0);
    const totalCredit = months.reduce((sum, month) => sum + month.credit, 0);
    if (totalCredit > totalDebit * MAX_CREDIT_SHARE) {
        return null;
    }

    const spends = months.map(netSpend);
    const actualTotal = totalDebit - totalCredit;
    const activeMonths = spends.filter((spend) => spend > 0).length;

    if (plannedMonthly <= 0) {
        return activeMonths >= MIN_ACTIVE_MONTHS_WITHOUT_BUDGET && actualTotal >= MIN_GAP_PER_MONTH * monthCount
            ? "noBudget"
            : null;
    }

    const plannedTotal = plannedMonthly * monthCount;
    const gap = actualTotal - plannedTotal;
    if (Math.abs(gap) < Math.max(MIN_GAP_PER_MONTH * monthCount, MIN_GAP_RATIO * plannedTotal)) {
        return null;
    }

    const kind: BudgetInsightKind = gap > 0 ? "overBudget" : "underBudget";
    const isMonthlyPoste = activeMonths >= monthCount - 2;
    if (isMonthlyPoste) {
        const monthsInGapDirection = spends.filter((spend) => kind === "overBudget" ? spend > plannedMonthly : spend < plannedMonthly).length;
        if (monthsInGapDirection < Math.ceil((monthCount * 2) / 3)) {
            return null;
        }
    }

    return kind;
}
