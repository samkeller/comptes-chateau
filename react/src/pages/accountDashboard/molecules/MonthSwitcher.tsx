import { Button } from "primereact/button";
import { formatMonthLabel, isSameMonth, shiftMonth } from "../monthNavigation";

interface MonthSwitcherProps {
    /** N'importe quel jour du mois affiché. */
    month: Date;
    onChange: (month: Date) => void;
}

/** Navigation mois par mois, placée dans la carte qu'elle filtre. */
export default function MonthSwitcher({ month, onChange }: MonthSwitcherProps) {
    const isCurrentMonth = isSameMonth(month, new Date());

    return (
        <div className="flex shrink-0 items-center">
            <div className="flex items-center">
                <Button
                    icon="pi pi-angle-left"
                    text rounded
                    aria-label="Mois précédent"
                    onClick={() => onChange(shiftMonth(month, -1))}
                />
                <span className="min-w-28 text-center text-base font-semibold whitespace-nowrap" aria-live="polite">{formatMonthLabel(month)}</span>
                <Button
                    icon="pi pi-angle-right"
                    text rounded
                    aria-label="Mois suivant"
                    onClick={() => onChange(shiftMonth(month, 1))}
                />
            </div>
            {!isCurrentMonth && (
                <Button
                    icon="pi pi-calendar"
                    text rounded
                    aria-label="Revenir au mois en cours"
                    onClick={() => onChange(new Date())}
                />
            )}
        </div>
    );
}
