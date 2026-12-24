/**
 * Convertit un montant en une chaîne de caractères formatée en euros.
 * @param amount Montant à formater.
 * @param options.rounded Arrondit à l'euro : pour une moyenne ou un ordre de grandeur, les centimes n'ont pas de sens.
 */
export function toMonetaryAmount(amount: number, { rounded = false }: { rounded?: boolean } = {}): string {
    return new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
        ...(rounded && { maximumFractionDigits: 0 }),
    }).format(amount);
}
