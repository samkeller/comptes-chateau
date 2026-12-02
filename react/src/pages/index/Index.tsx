import { useEffect, useMemo, useState } from "react";
import { Button } from "primereact/button";
import { Card } from "primereact/card";
import { ProgressSpinner } from "primereact/progressspinner";
import { useConnectedUser } from "../../context/useConnectedUser";
import AccountService from "../../services/AccountService";
import DashboardService from "../../services/DashboardService";
import { toMonetaryAmount } from "../../utils/NumberUtils";
import { PageTemplate } from "../PageTemplate";
import HomeWelcomeCard from "./components/HomeWelcomeCard";
import type { DashboardOverview } from "@chocosous/shared";
import Account from "@/interfaces/Account";
import AccountOverview from "./components/molecules/AccountOverview";

export interface AccountOverviewModel {
    account: Account;
    overview: DashboardOverview;
}

export default function Index() {
    const { connectedUser: user } = useConnectedUser();
    const [loading, setLoading] = useState<boolean>(true);
    const [accountOverviews, setAccountOverviews] = useState<AccountOverviewModel[]>([]);
    /**
     * Échec du chargement : on n'affiche pas de soldes plutôt que des totaux à 0 € trompeurs.
     * Le détail de l'erreur est déjà affiché en toast par l'intercepteur HTTP.
     */
    const [loadFailed, setLoadFailed] = useState<boolean>(false);
    /** Incrémenté par « Réessayer » pour relancer le chargement. */
    const [loadAttempt, setLoadAttempt] = useState<number>(0);

    useEffect(() => {
        let isMounted = true;

        const loadHomeData = async () => {
            setLoading(true);
            setLoadFailed(false);

            try {
                const accounts = await new AccountService().getAllAccounts();
                if (!isMounted) {
                    return;
                }

                if (accounts.length === 0) {
                    setAccountOverviews([]);
                    return;
                }

                const overviews = await Promise.all(
                    accounts.map(async (account) => ({
                        account,
                        overview: await new DashboardService().getAccountOverview(account.id)
                    }))
                );

                if (!isMounted) {
                    return;
                }

                setAccountOverviews(overviews);
            } catch {
                if (isMounted) {
                    setLoadFailed(true);
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        void loadHomeData();

        return () => {
            isMounted = false;
        };
    }, [loadAttempt]);

    const totalCurrentBalance = useMemo(
        () => accountOverviews.reduce((acc, item) => acc + item.overview.currentBalance, 0),
        [accountOverviews]
    );

    const totalForecastBalanceMonthEnd = useMemo(
        () => accountOverviews.reduce((acc, item) => acc + item.overview.forecastBalanceMonthEnd, 0),
        [accountOverviews]
    );

    const totalForecastBalanceThreeMonths = useMemo(
        () => accountOverviews.reduce((acc, item) => acc + item.overview.forecastBalanceThreeMonths, 0),
        [accountOverviews]
    );

    return (
        <PageTemplate pageTitle="Accueil">
            <div className="flex flex-col gap-6">
                {loading ? (
                    <div className="flex justify-center p-12">
                        <ProgressSpinner />
                    </div>
                ) : (
                    <>
                        {user && <HomeWelcomeCard user={user} />}

                        {loadFailed ? (
                            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-surface p-10 text-center text-muted-color">
                                Impossible de charger les soldes des comptes.
                                <Button
                                    label="Réessayer"
                                    icon="pi pi-refresh"
                                    outlined
                                    onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                                />
                            </div>
                        ) : (
                            <>
                                <Card title="Synthèse">
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                        <div>
                                            <div className="text-sm text-surface-500">Solde actuel</div>
                                            <div className="text-3xl font-bold text-surface-900">{toMonetaryAmount(totalCurrentBalance)}</div>
                                        </div>
                                        <div>
                                            <div className="text-sm text-surface-500">Solde prévisionnel (fin du mois)</div>
                                            <div className="text-3xl font-bold text-surface-900">{toMonetaryAmount(totalForecastBalanceMonthEnd)}</div>
                                        </div>
                                        <div>
                                            <div className="text-sm text-surface-500">Solde prévisionnel (trois mois)</div>
                                            <div className="text-3xl font-bold text-surface-900">{toMonetaryAmount(totalForecastBalanceThreeMonths)}</div>
                                        </div>
                                    </div>
                                </Card>
                                <Card title="Vue synthétique par compte">
                                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                                        {accountOverviews.map((model) => (
                                            <AccountOverview
                                                key={model.account.id}
                                                model={model}
                                            />
                                        ))}
                                    </div>
                                </Card>
                            </>
                        )}
                    </>
                )}
            </div>
        </PageTemplate>
    );
}