import AccountLineRule from "@/interfaces/AccountLineRule";

/**
 * Suggestions de libellés pour un compte, une seule par libellé.
 * Un poste n'existe que dans son compte : celui d'une règle d'un autre compte est retiré (la nature, elle, est commune).
 */
export function toAccountSuggestions(rules: AccountLineRule[], accountId: number): AccountLineRule[] {
    const suggestionByLabel = new Map<string, AccountLineRule>();

    for (const rule of rules) {
        const key = rule.label.toLowerCase();
        if (rule.accountId === accountId) {
            suggestionByLabel.set(key, rule);
        } else if (!suggestionByLabel.has(key)) {
            suggestionByLabel.set(key, new AccountLineRule({ ...rule, posteId: undefined, poste: undefined }));
        }
    }

    return [...suggestionByLabel.values()];
}
