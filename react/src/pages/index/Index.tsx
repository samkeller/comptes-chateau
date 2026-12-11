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
import AccountsToCheck from "./components/molecules/AccountsToCheck";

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
            <div className="flex flex-col gap-4">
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
                                    onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                                />
                            </div>
                        ) : (
                            <>
                                <AccountsToCheck models={accountOverviews} />
                                <Card title="Synthèse">
                                    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3">
                                        <div className="col-span-2 md:col-span-1">
                                            <dt className="text-sm text-muted-color">Solde actuel</dt>
                                            <dd className="m-0 text-3xl font-bold">{toMonetaryAmount(totalCurrentBalance)}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-sm text-muted-color">Fin du mois</dt>
                                            <dd className="m-0 text-xl font-bold md:text-3xl">{toMonetaryAmount(totalForecastBalanceMonthEnd)}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-sm text-muted-color">Dans 3 mois</dt>
                                            <dd className="m-0 text-xl font-bold md:text-3xl">{toMonetaryAmount(totalForecastBalanceThreeMonths)}</dd>
                                        </div>
                                    </dl>
                                </Card>
                                <section className="flex flex-col gap-3">
                                    <h2 className="m-0 text-xl font-semibold">Comptes</h2>
                                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                                        {accountOverviews.map((model) => (
                                            <AccountOverview
                                                key={model.account.id}
                                                model={model}
                                            />
                                        ))}
                                    </div>
                                </section>
                            </>
                        )}
                    </>
                )}
            </div>
        </PageTemplate>
    );
}