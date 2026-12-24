import { toMonetaryAmount } from "@/utils/NumberUtils";
import type { BudgetPosteHistoryDto } from "@chocosous/shared";

/** Même grammaire que les écarts au budget du tableau mensuel (MonthlyPosteTable) : flèche et couleur sur le montant. */
const DEVIATIONS = {
    overBudget: { className: "text-error", icon: "pi pi-arrow-up-right", label: "Au-dessus du budget" },
    underBudget: { className: "text-success", icon: "pi pi-arrow-down-right", label: "En dessous du budget" },
} as const;

/**
 * Dépense moyenne réelle d'un poste, signée comme le montant d'une ligne de budget.
 * Un écart net (règles côté serveur : budgetInsightRules) la colore et lui ajoute une flèche.
 */
export default function BudgetPosteAverage({ poste }: { poste: BudgetPosteHistoryDto }) {
    const amount = toMonetaryAmount(-poste.monthlyAverage, { rounded: true });
    const deviation = poste.insight === "overBudget" || poste.insight === "underBudget" ? DEVIATIONS[poste.insight] : null;

    if (!deviation) {
        return <span className="justify-self-end text-muted-color">{amount}</span>;
    }

    return (
        <span className={`inline-flex items-center gap-1 justify-self-end ${deviation.className}`}>
            {amount}
            <i className={deviation.icon} role="img" aria-label={deviation.label} />
        </span>
    );
}
