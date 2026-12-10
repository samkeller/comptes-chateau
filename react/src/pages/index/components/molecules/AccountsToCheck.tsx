import type { AccountOverviewModel } from "../../Index";
import { useNavigateToAccount } from "../../hooks/useNavigateToAccount";

interface AccountsToCheckProps {
    models: AccountOverviewModel[];
}

/**
 * Ce qui demande une action en arrivant : une ligne par compte ayant des opérations à vérifier.
 * Même fond que les cartes ; seule la pastille du compteur porte la couleur d'alerte.
 */
export default function AccountsToCheck({ models }: AccountsToCheckProps) {
    const navigateToAccount = useNavigateToAccount();
    const toCheck = models.filter(({ overview }) => overview.operationsToCheckInAccountCount > 0);

    if (toCheck.length === 0) {
        return null;
    }

    return (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {toCheck.map(({ account, overview }) => {
                const count = overview.operationsToCheckInAccountCount;
                const horsCompte = overview.operationsToCheckHorsCompteCount;
                return (
                    <li key={account.id}>
                        <button
                            type="button"
                            className="flex w-full cursor-pointer items-center gap-3 rounded-md bg-card p-3 text-left transition-colors hover:bg-surface-200/40 focus-visible:outline-2 focus-visible:outline-primary"
                            onClick={() => navigateToAccount(account.id, "accountChecks")}
                        >
                            <span className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-warn/15 px-2 text-lg font-bold text-warn">
                                {count}
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="font-semibold">{count > 1 ? "opérations à vérifier" : "opération à vérifier"}</span>
                                <span className="truncate text-sm text-muted-color">
                                    {account.label}
                                    {horsCompte > 0 && ` · + ${horsCompte} hors compte`}
                                </span>
                            </span>
                            <i className="pi pi-chevron-right text-muted-color" aria-hidden="true" />
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
