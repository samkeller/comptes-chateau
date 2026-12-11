import { PageTemplate } from "../PageTemplate";
import { Card } from "primereact/card";
import { useEffect, useMemo, useState } from "react";
import DashboardService from "../../services/DashboardService";
import type { DashboardOverview, BudgetByPoste } from "@chocosous/shared";
import { toMonetaryAmount } from "../../utils/NumberUtils";
import MonthlyDashboard from "./monthlyDashboard/MonthlyDashboard";
import { useAccountId } from "../../hooks/useAccountId";
import BudgetDetailsByPosteCard from "./BudgetDetailsByPosteCard";
import { ProgressBar } from "primereact/progressbar";
import { ProgressSpinner } from "primereact/progressspinner";
import DashboardBalanceCard from "./molecules/DashboardBalanceCard";
import MonthSwitcher from "./molecules/MonthSwitcher";
import { formatMonthLabel, isSameMonth } from "./monthNavigation";

const dashboardService = new DashboardService();

export default function AccountDashboard() {
    const accountId = useAccountId();
    const [overview, setOverview] = useState<DashboardOverview | null>(null);
    const [budgetData, setBudgetData] = useState<BudgetByPoste[]>([]);
    const [currentBudgetDate, setCurrentBudgetDate] = useState<Date>(new Date());

    useEffect(() => {
        // Change seulement si l'accountId change
        dashboardService.getAccountOverview(accountId).then((overviewData) => setOverview(overviewData))
    }, [accountId]);

    useEffect(() => {
        // Change si l'accountId ou la date du budget change
        dashboardService.getBudgetByPoste(accountId, currentBudgetDate.getMonth() + 1, currentBudgetDate.getFullYear())
            .then((data) => setBudgetData(data))
    }, [accountId, currentBudgetDate]);

    const totalBudget = useMemo(() => budgetData.reduce((s, d) => s + d.budgetAmount, 0), [budgetData]);
    const totalActual = useMemo(() => budgetData.reduce((s, d) => s + d.actualAmount, 0), [budgetData]);
    const remaining = totalBudget - totalActual;

    const daysRemainingInMonth = useMemo(() => {
        const today = new Date();
        const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        return lastDay.getDate() - today.getDate();
    }, []);
    const isCurrentMonth = isSameMonth(currentBudgetDate, new Date());

    const totalPct = totalBudget > 0 ? (totalActual / totalBudget) * 100 : 0;
    const isGloballyOver = remaining < 0;

    return (
        <PageTemplate pageTitle="Dashboard">
            {overview ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <DashboardBalanceCard
                        overview={overview}
                    />
                    <Card
                        title={
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                Dépenses
                                <MonthSwitcher month={currentBudgetDate} onChange={setCurrentBudgetDate} />
                            </div>
                        }
                        className="h-full flex flex-col justify-between"
                    >
                        <div className="flex flex-wrap justify-between items-center gap-x-2 mb-1 text-lg font-semibold">
                            Budget global
                            <span className={`whitespace-nowrap ${isGloballyOver ? "text-error" : ""}`}>
                                {toMonetaryAmount(totalActual)}
                                {" / "}
                                {toMonetaryAmount(totalBudget)}
                                {
                                    isGloballyOver && <i
                                        className="pi pi-exclamation-triangle ml-1"
                                        title="Dépassement du budget"
                                    />
                                }
                            </span>
                        </div>
                        <ProgressBar
                            value={Math.min(100, totalPct)}
                            displayValueTemplate={() => <span>{totalPct.toFixed(2)}%</span>}
                        />
                        {isCurrentMonth && (
                            <div className="flex justify-end text-muted-color text-sm mt-4">
                                {daysRemainingInMonth} jour(s) restant(s)
                            </div>
                        )}
                    </Card>
                    {/* Mobile : juste sous la carte Dépenses, dont il suit le mois. Desktop : en bas à droite. */}
                    <div className="lg:order-last">
                        <BudgetDetailsByPosteCard
                            budgetData={budgetData}
                            monthLabel={formatMonthLabel(currentBudgetDate)}
                        />
                    </div>
                    <MonthlyDashboard accountId={accountId} />
                </div>
            ) : (
                <div className="flex justify-center p-12">
                    <ProgressSpinner />
                </div>
            )}
        </PageTemplate>
    );
}
