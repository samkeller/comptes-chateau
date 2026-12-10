import { toMonetaryAmount } from "@/utils/NumberUtils";
import { Button } from "primereact/button";
import { ProgressBar } from "primereact/progressbar";
import type { AccountOverviewModel } from "../../Index";
import { useNavigateToAccount } from "../../hooks/useNavigateToAccount";

interface AccountOverviewProps {
    model: AccountOverviewModel;
}

const balanceClassName = (amount: number) => (amount < 0 ? "text-error" : "");

/** Carte d'un compte : solde, prévisions et consommation du budget du mois. */
export default function AccountOverview({ model }: AccountOverviewProps) {
    const { account, overview } = model;
    const navigateToAccount = useNavigateToAccount();

    const hasBudget = overview.monthlyBudget > 0;
    const budgetProgress = hasBudget ? (overview.monthExpenses / overview.monthlyBudget) * 100 : 0;
    const isOverBudget = budgetProgress >= 100;

    return (
        <article className="flex flex-col gap-3 rounded-md bg-card p-4">
            <header className="flex items-center justify-between gap-2">
                <h3 className="m-0 truncate text-lg font-semibold">{account.label}</h3>
                <Button
                    label="Voir"
                    icon="pi pi-arrow-right"
                    iconPos="right"
                    text
                    aria-label={`Voir le compte ${account.label}`}
                    onClick={() => navigateToAccount(account.id, "dashboard")}
                />
            </header>

            <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2">
                <div className="col-span-2">
                    <dt className="text-xs text-muted-color">Solde</dt>
                    <dd className={`m-0 text-2xl font-bold ${balanceClassName(overview.currentBalance)}`}>{toMonetaryAmount(overview.currentBalance)}</dd>
                </div>
                <div>
                    <dt className="text-xs text-muted-color">Fin du mois</dt>
                    <dd className={`m-0 font-semibold ${balanceClassName(overview.forecastBalanceMonthEnd)}`}>{toMonetaryAmount(overview.forecastBalanceMonthEnd)}</dd>
                </div>
                <div>
                    <dt className="text-xs text-muted-color">Dans 3 mois</dt>
                    <dd className={`m-0 font-semibold ${balanceClassName(overview.forecastBalanceThreeMonths)}`}>{toMonetaryAmount(overview.forecastBalanceThreeMonths)}</dd>
                </div>
            </dl>

            {hasBudget && (
                <div className="flex items-center gap-3">
                    <ProgressBar
                        value={Math.min(100, budgetProgress)}
                        displayValueTemplate={() => null}
                        className="h-2 flex-1"
                        aria-label="Budget du mois consommé"
                        pt={isOverBudget ? { value: { style: { backgroundColor: "var(--color-error)" } } } : undefined}
                    />
                    <span className={`shrink-0 text-sm whitespace-nowrap ${isOverBudget ? "text-error font-semibold" : "text-muted-color"}`}>
                        {toMonetaryAmount(overview.monthExpenses)} / {toMonetaryAmount(overview.monthlyBudget)}
                        {isOverBudget && <i className="pi pi-exclamation-triangle ml-1" aria-label="Budget dépassé" />}
                    </span>
                </div>
            )}
        </article>
    );
}
