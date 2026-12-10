export const isSameMonth = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

/** Le 1er du mois décalé de `offset` mois : partir du 1er évite qu'un 31 saute un mois de 30 jours. */
export const shiftMonth = (month: Date, offset: number) => new Date(month.getFullYear(), month.getMonth() + offset, 1);

/** « Novembre 2026 » */
export function formatMonthLabel(month: Date): string {
    const label = month.toLocaleString("fr-FR", { month: "long", year: "numeric" });
    return label.charAt(0).toUpperCase() + label.slice(1);
}
