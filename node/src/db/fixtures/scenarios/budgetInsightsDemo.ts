import { In, Like, type EntityManager } from "typeorm";
import { Account } from "../../../modules/accounts/entities/Account";
import { AccountLine } from "../../../modules/accounts/entities/AccountLine";
import { AccountLinePoste } from "../../../modules/accounts/entities/AccountLinePoste";
import { AccountUser } from "../../../modules/accounts/entities/AccountUser";
import { BudgetItem } from "../../../modules/accounts/entities/BudgetItem";
import { RecurringExpense } from "../../../modules/accounts/entities/RecurringExpense";
import type { Scenario } from "./Scenario";

/**
 * Préfixe de tout ce que crée le scénario : c'est ainsi que `clean` le retrouve.
 * Distinct de « [Démo] » (notifications-demo), dont le nettoyage supprime tous les comptes ainsi préfixés.
 */
const DEMO = "[Démo budget]";

interface DemoPoste {
    label: string;
    color: string;
    /** Budget de dépense mensuel (ligne de budget), absent si le poste n'en a pas. */
    budget?: number;
    /** Dépense récurrente mensuelle, à la place d'une ligne de budget. */
    recurring?: number;
    /** Dépenses des 12 derniers mois complets, du plus ancien au plus récent. */
    spends: number[];
    expected: string;
}

/** Montants calqués sur les cas observés en production (décembre 2026), libellés génériques. */
const POSTES: DemoPoste[] = [
    { label: "Courses", color: "#22c55e", budget: 511, spends: [947, 686, 576, 581, 885, 520, 544, 650, 422, 501, 1263, 316], expected: "dépasse" },
    { label: "Restaurants", color: "#f97316", budget: 190, spends: [56, 256, 102, 77, 186, 201, 112, 113, 45, 70, 165, 37], expected: "sous le budget" },
    { label: "Animaux", color: "#a855f7", budget: 100, spends: [105, 173, 32, 170, 41, 1037, 140, 1388, 799, 476, 1547, 175], expected: "dépasse" },
    { label: "Santé", color: "#ef4444", spends: [0, 0, 0, 112, 334, 772, 62, 107, 18, 64, 29, 0], expected: "sans budget" },
    { label: "Cadeaux", color: "#ec4899", spends: [0, 0, 0, 983, 27, 154, 129, 70, 0, 15, 85, 0], expected: "sans budget, ponctuel" },
    { label: "Logement", color: "#0ea5e9", recurring: 1370, spends: [1476, 1301, 1174, 1369, 1319, 1327, 1307, 1307, 1389, 1428, 1301, 1339], expected: "rien : suit le prévu" },
    { label: "Vacances", color: "#14b8a6", budget: 100, spends: [22, 156, 143, 0, 8, 556, 129, 0, 105, 220, 0, 0], expected: "rien : écart trop faible" },
    { label: "Épargne", color: "#eab308", spends: [0, 0, 0, 7798, 0, 0, 0, 0, 0, 0, 0, 0], expected: "rien : un seul virement" },
];

async function clean(manager: EntityManager): Promise<void> {
    const accountIds = (await manager.findBy(Account, { label: Like(`${DEMO}%`) })).map((account) => account.id);
    if (accountIds.length === 0) {
        return;
    }
    await manager.delete(AccountLine, { accountId: In(accountIds) });
    await manager.delete(RecurringExpense, { accountId: In(accountIds) });
    await manager.delete(BudgetItem, { account: { id: In(accountIds) } });
    await manager.delete(AccountLinePoste, { accountId: In(accountIds) });
    await manager.delete(AccountUser, { accountId: In(accountIds) });
    await manager.delete(Account, { id: In(accountIds) });
}

/** Compte dont les postes couvrent chaque indice du budget global, et les cas où il doit se taire. */
export const budgetInsightsDemo: Scenario = {
    name: "budget-insights-demo",
    description: "Compte avec 12 mois de dépenses qui déclenchent (ou non) chaque indice « À revoir » du budget (préfixe « [Démo budget] »).",
    async seed(fixtures, now) {
        const account = await fixtures.accounts.create({
            label: `${DEMO} Compte courant`,
            baseLineAmount: 1000,
            baseLineEffectiveDate: new Date(now.getFullYear() - 1, now.getMonth() - 1, 1),
        });

        for (const [index, poste] of POSTES.entries()) {
            const created = await fixtures.postes.create({ accountId: account.id, label: poste.label, color: poste.color });
            if (poste.budget) {
                await fixtures.budgetItems.create({ accountId: account.id, posteId: created.id, label: poste.label, amount: -poste.budget, sortOrder: index + 1 });
            }
            if (poste.recurring) {
                await fixtures.recurringExpenses.create({
                    accountId: account.id, posteId: created.id, label: `${poste.label} (récurrent)`, solde: -poste.recurring,
                    nextOccurrence: new Date(now.getFullYear(), now.getMonth() + 1, 1),
                });
            }
            for (const [monthIndex, debit] of poste.spends.entries()) {
                if (debit === 0) {
                    continue;
                }
                await fixtures.accountLines.create({
                    accountId: account.id,
                    posteId: created.id,
                    label: `${poste.label} (${poste.expected})`,
                    debit,
                    dateOperation: new Date(now.getFullYear(), now.getMonth() - 12 + monthIndex, 15),
                });
            }
        }
    },
    clean,
};
