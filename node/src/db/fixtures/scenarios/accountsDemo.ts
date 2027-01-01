import { subMonths, subDays } from "date-fns";
import { In, Like, type EntityManager } from "typeorm";
import { Account } from "../../../modules/accounts/entities/Account";
import { AccountLine } from "../../../modules/accounts/entities/AccountLine";
import { AccountLinePoste } from "../../../modules/accounts/entities/AccountLinePoste";
import { AccountUser, AccountUserRole } from "../../../modules/accounts/entities/AccountUser";
import { BudgetItem } from "../../../modules/accounts/entities/BudgetItem";
import { RecurringExpense } from "../../../modules/accounts/entities/RecurringExpense";
import { User } from "../../../modules/core/entities/User";
import type { Fixtures } from "../Fixtures";
import type { Scenario } from "./Scenario";

const DEMO = "[Démo comptes]";
const isDemo = Like(`${DEMO}%`);

async function findOrCreateUsers(fixtures: Fixtures): Promise<{ alice: User; bob: User; charlie: User }> {
    const manager = fixtures.manager;
    const userRepo = manager.getRepository(User);

    let alice = await userRepo.findOneBy({ username: "Alice" });
    if (!alice) {
        alice = await fixtures.users.create({ username: "Alice", avatar: "004-woman.png", totalXp: 350 });
    }

    let bob = await userRepo.findOneBy({ username: "Bob" });
    if (!bob) {
        bob = await fixtures.users.create({ username: "Bob", avatar: "005-man-1.png", totalXp: 120 });
    }

    let charlie = await userRepo.findOneBy({ username: "Charlie" });
    if (!charlie) {
        charlie = await fixtures.users.create({ username: "Charlie", avatar: "003-boy.png", totalXp: 40 });
    }

    return { alice, bob, charlie };
}

async function seedPersonalAccount(fixtures: Fixtures, owner: User, now: Date): Promise<void> {
    const account = await fixtures.accounts.create({
        label: `${DEMO} Compte courant Alice`,
        bank: "Banque Postale",
        baseLineAmount: 2500,
        baseLineEffectiveDate: subMonths(now, 6),
        ownerUserId: owner.id,
    });

    const posteCourses = await fixtures.postes.create({ accountId: account.id, label: "Courses", color: "#22c55e" });
    const posteLoyer = await fixtures.postes.create({ accountId: account.id, label: "Loyer", color: "#0ea5e9" });
    const posteTransport = await fixtures.postes.create({ accountId: account.id, label: "Transports", color: "#f97316" });
    const posteLoisirs = await fixtures.postes.create({ accountId: account.id, label: "Loisirs", color: "#a855f7" });

    await fixtures.budgetItems.create({ accountId: account.id, posteId: posteCourses.id, label: "Courses", amount: -400 });
    await fixtures.budgetItems.create({ accountId: account.id, posteId: posteLoyer.id, label: "Loyer", amount: -850 });
    await fixtures.budgetItems.create({ accountId: account.id, posteId: posteTransport.id, label: "Transports", amount: -75 });

    await fixtures.recurringExpenses.create({
        accountId: account.id, posteId: posteLoyer.id, label: "Loyer mensuel",
        solde: -850, nextOccurrence: new Date(now.getFullYear(), now.getMonth() + 1, 5),
    });

    for (let m = 5; m >= 0; m--) {
        const month = subMonths(now, m);
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteLoyer.id, label: `${DEMO} Loyer`,
            debit: 850, dateOperation: new Date(month.getFullYear(), month.getMonth(), 5), isChecked: true, dateValeur: new Date(month.getFullYear(), month.getMonth(), 6),
        });
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteCourses.id, label: `${DEMO} Supermarché`,
            debit: 95 + Math.round(Math.random() * 80), dateOperation: new Date(month.getFullYear(), month.getMonth(), 12),
            isChecked: m > 0, dateValeur: m > 0 ? new Date(month.getFullYear(), month.getMonth(), 13) : null,
        });
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteCourses.id, label: `${DEMO} Marché`,
            debit: 30 + Math.round(Math.random() * 25), dateOperation: new Date(month.getFullYear(), month.getMonth(), 20),
            isChecked: m > 1, dateValeur: m > 1 ? new Date(month.getFullYear(), month.getMonth(), 21) : null,
        });
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteTransport.id, label: `${DEMO} Pass Navigo`,
            debit: 86, dateOperation: new Date(month.getFullYear(), month.getMonth(), 1), isChecked: true, dateValeur: new Date(month.getFullYear(), month.getMonth(), 2),
        });
    }

    await fixtures.accountLines.create({
        accountId: account.id, posteId: posteLoisirs.id, label: `${DEMO} Concert`,
        debit: 45, dateOperation: subDays(now, 3),
    });
    await fixtures.accountLines.create({
        accountId: account.id, label: `${DEMO} Salaire`,
        credit: 2200, dateOperation: new Date(now.getFullYear(), now.getMonth(), 25), isChecked: true, dateValeur: new Date(now.getFullYear(), now.getMonth(), 25),
    });
}

async function seedSharedAccount(fixtures: Fixtures, alice: User, bob: User, now: Date): Promise<void> {
    const account = await fixtures.accounts.create({
        label: `${DEMO} Compte commun`,
        bank: "Crédit Agricole",
        baseLineAmount: 5000,
        baseLineEffectiveDate: subMonths(now, 12),
        ownerUserId: alice.id,
    });

    await fixtures.manager.getRepository(AccountUser).save({
        accountId: account.id,
        userId: bob.id,
        role: AccountUserRole.MEMBER,
    });

    const posteMaison = await fixtures.postes.create({ accountId: account.id, label: "Maison", color: "#14b8a6" });
    const posteEnergie = await fixtures.postes.create({ accountId: account.id, label: "Énergie", color: "#ef4444" });
    const posteAssurance = await fixtures.postes.create({ accountId: account.id, label: "Assurance", color: "#6366f1" });

    await fixtures.budgetItems.create({ accountId: account.id, posteId: posteMaison.id, label: "Maison", amount: -300 });
    await fixtures.budgetItems.create({ accountId: account.id, posteId: posteEnergie.id, label: "Énergie", amount: -150 });

    for (let m = 5; m >= 0; m--) {
        const month = subMonths(now, m);
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteMaison.id, label: `${DEMO} Travaux jardin`,
            debit: 60 + Math.round(Math.random() * 100), dateOperation: new Date(month.getFullYear(), month.getMonth(), 10),
            isChecked: m > 0, dateValeur: m > 0 ? new Date(month.getFullYear(), month.getMonth(), 11) : null,
        });
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteEnergie.id, label: `${DEMO} EDF`,
            debit: 120 + Math.round(Math.random() * 40), dateOperation: new Date(month.getFullYear(), month.getMonth(), 15),
            isChecked: m > 0, dateValeur: m > 0 ? new Date(month.getFullYear(), month.getMonth(), 16) : null,
        });
        await fixtures.accountLines.create({
            accountId: account.id, posteId: posteAssurance.id, label: `${DEMO} Assurance habitation`,
            debit: 65, dateOperation: new Date(month.getFullYear(), month.getMonth(), 8), isChecked: true, dateValeur: new Date(month.getFullYear(), month.getMonth(), 9),
        });
    }
}

async function seedSavingsAccount(fixtures: Fixtures, bob: User, now: Date): Promise<void> {
    const account = await fixtures.accounts.create({
        label: `${DEMO} Épargne Bob`,
        bank: "Boursorama",
        baseLineAmount: 15000,
        baseLineEffectiveDate: subMonths(now, 12),
        ownerUserId: bob.id,
    });

    for (let m = 11; m >= 0; m--) {
        const month = subMonths(now, m);
        await fixtures.accountLines.create({
            accountId: account.id, label: `${DEMO} Virement épargne`,
            credit: 500, dateOperation: new Date(month.getFullYear(), month.getMonth(), 28), isChecked: true, dateValeur: new Date(month.getFullYear(), month.getMonth(), 28),
        });
    }
}

async function clean(manager: EntityManager): Promise<void> {
    const accountIds = (await manager.findBy(Account, { label: isDemo })).map((a) => a.id);
    if (accountIds.length > 0) {
        await manager.delete(RecurringExpense, { accountId: In(accountIds) });
        await manager.delete(BudgetItem, { account: { id: In(accountIds) } });
        await manager.delete(AccountLine, { accountId: In(accountIds) });
        await manager.delete(AccountLinePoste, { accountId: In(accountIds) });
        await manager.delete(AccountUser, { accountId: In(accountIds) });
        await manager.delete(Account, { id: In(accountIds) });
    }

    for (const username of ["Alice", "Bob", "Charlie"]) {
        const user = await manager.findOneBy(User, { username });
        if (!user) continue;
        const stillMember = await manager.existsBy(AccountUser, { userId: user.id });
        if (!stillMember) {
            await manager.delete(User, { id: user.id });
        }
    }
}

export const accountsDemo: Scenario = {
    name: "accounts-demo",
    description: "3 utilisateurs, 3 comptes (perso, commun, épargne) avec postes, budgets et 6 mois d'opérations (préfixe « [Démo comptes] »).",
    async seed(fixtures, now) {
        const { alice, bob } = await findOrCreateUsers(fixtures);
        await seedPersonalAccount(fixtures, alice, now);
        await seedSharedAccount(fixtures, alice, bob, now);
        await seedSavingsAccount(fixtures, bob, now);
    },
    clean,
};
