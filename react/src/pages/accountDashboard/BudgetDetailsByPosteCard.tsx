import { Card } from "primereact/card";
import type { BudgetByPoste } from "@chocosous/shared";
import BudgetPosteRow from "./molecules/BudgetPosteRow";

interface BudgetDetailsByPosteCardProps {
    budgetData: BudgetByPoste[];
    /** Mois affiché, choisi dans la carte Dépenses. */
    monthLabel: string;
}

export default function BudgetDetailsByPosteCard({ budgetData, monthLabel }: BudgetDetailsByPosteCardProps) {
    return (
        <Card title="Dépenses par poste" subTitle={monthLabel} className="h-full">
            {budgetData.length > 0 && (
                <div className="flex flex-col gap-3">
                    {budgetData.map((row) => (
                        <BudgetPosteRow key={row.posteId} row={row} />
                    ))}
                </div>
            )}
        </Card>
    );
}
