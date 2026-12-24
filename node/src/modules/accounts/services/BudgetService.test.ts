import { describe, expect, it } from "vitest";
import { TEST_ACCOUNT_ID, fixtures, testDataSource } from "../../../tests/testDbSetup";
import { RecurringExpenseFrequency } from "../entities/RecurringExpense";
import BudgetService from "./BudgetService";

describe("BudgetService", () => {
    it("returns signed unified budget lines with explicit debit and credit amounts", async () => {
        const accountId = TEST_ACCOUNT_ID;
        const poste = await fixtures.postes.create({ accountId, label: "Logement" });

        await fixtures.budgetItems.create({ accountId, posteId: poste.id, label: "Budget courses", amount: -240, sortOrder: 1 });
        await fixtures.budgetItems.create({ accountId, posteId: poste.id, label: "Budget prime", amount: 120, sortOrder: 2 });
        await fixtures.recurringExpenses.create({
            accountId, posteId: poste.id, label: "Loyer", solde: -900,
            nextOccurrence: new Date("2026-10-01"), frequency: RecurringExpenseFrequency.MONTHLY,
        });
        await fixtures.recurringExpenses.create({
            accountId, posteId: poste.id, label: "Prime annuelle", solde: 1200,
            nextOccurrence: new Date("2026-12-01"), frequency: RecurringExpenseFrequency.YEARLY,
        });

        const lines = await new BudgetService(testDataSource.manager).getUnifiedBudgetByPoste(TEST_ACCOUNT_ID);

        expect(lines).toEqual(expect.arrayContaining([
            expect.objectContaining({
                source: "budget",
                label: "Budget courses",
                amount: -240,
                debit: 240,
                credit: 0,
            }),
            expect.objectContaining({
                source: "budget",
                label: "Budget prime",
                amount: 120,
                debit: 0,
                credit: 120,
            }),
            expect.objectContaining({
                source: "recurring",
                label: "Loyer",
                amount: -900,
                debit: 900,
                credit: 0,
            }),
            expect.objectContaining({
                source: "recurring",
                label: "Prime annuelle",
                amount: 100,
                debit: 0,
                credit: 100,
            }),
        ]));
    });

    it("budgets only planned expenses per poste, converted to a monthly amount", async () => {
        const accountId = TEST_ACCOUNT_ID;
        const courses = await fixtures.postes.create({ accountId, label: "Courses" });
        const finances = await fixtures.postes.create({ accountId, label: "Finances" });

        await fixtures.budgetItems.create({ accountId, posteId: courses.id, label: "Courses", amount: -500, sortOrder: 1 });
        await fixtures.recurringExpenses.create({
            accountId, posteId: courses.id, label: "Abonnement annuel", solde: -120,
            nextOccurrence: new Date("2026-12-01"), frequency: RecurringExpenseFrequency.YEARLY,
        });
        await fixtures.recurringExpenses.create({
            accountId, posteId: finances.id, label: "Salaire", solde: 3000,
            nextOccurrence: new Date("2026-12-01"), frequency: RecurringExpenseFrequency.MONTHLY,
        });

        const byPoste = await new BudgetService(testDataSource.manager).getBudgetByPoste(accountId);

        expect(byPoste.get(courses.id)?.amount).toBeCloseTo(510);
        expect(byPoste.has(finances.id)).toBe(false);
    });

    describe("getBudgetHistory", () => {
        const now = new Date(2026, 11, 24);

        const monthlyDebits = async (posteId: number, label: string, debit: number, monthCount: number) => {
            for (let index = 0; index < monthCount; index++) {
                await fixtures.accountLines.create({
                    accountId: TEST_ACCOUNT_ID, posteId, label, debit,
                    dateOperation: new Date(2026, 10 - index, 10),
                });
            }
        };

        it("compares each poste to the last 12 complete months and flags the clear gaps", async () => {
            const accountId = TEST_ACCOUNT_ID;
            const courses = await fixtures.postes.create({ accountId, label: "Courses" });
            const sante = await fixtures.postes.create({ accountId, label: "Santé" });
            const loyer = await fixtures.postes.create({ accountId, label: "Loyer" });
            await fixtures.budgetItems.create({ accountId, posteId: courses.id, label: "Courses", amount: -300, sortOrder: 1 });
            await fixtures.recurringExpenses.create({ accountId, posteId: loyer.id, label: "Loyer", solde: -800, nextOccurrence: now });
            await monthlyDebits(courses.id, "Supermarché", 450, 12);
            await monthlyDebits(sante.id, "Pharmacie", 60, 12);
            await monthlyDebits(loyer.id, "Loyer", 800, 12);
            // Le mois en cours n'est pas terminé : il ne compte pas.
            await fixtures.accountLines.create({ accountId, posteId: courses.id, label: "Supermarché", debit: 5000, dateOperation: new Date(2026, 11, 2) });

            const history = await new BudgetService(testDataSource.manager).getBudgetHistory(accountId, now);

            expect(history).toMatchObject({ periodStart: "2025-12-01", periodEnd: "2026-11-30", monthCount: 12 });
            expect(history.postes).toEqual([
                expect.objectContaining({ posteLabel: "Courses", plannedMonthly: 300, actualTotal: 5400, monthlyAverage: 450, activeMonths: 12, insight: "overBudget" }),
                expect.objectContaining({ posteLabel: "Loyer", plannedMonthly: 800, insight: null }),
                expect.objectContaining({ posteLabel: "Santé", plannedMonthly: 0, actualTotal: 720, insight: "noBudget" }),
            ]);
        });

        it("starts the period at the first operation of a recent account", async () => {
            const accountId = TEST_ACCOUNT_ID;
            const epargne = await fixtures.postes.create({ accountId, label: "Épargne" });
            await fixtures.budgetItems.create({ accountId, posteId: epargne.id, label: "Épargne", amount: -100, sortOrder: 1 });
            await monthlyDebits(epargne.id, "Virement", 100, 4);

            const history = await new BudgetService(testDataSource.manager).getBudgetHistory(accountId, now);

            expect(history).toMatchObject({ periodStart: "2026-08-01", monthCount: 4 });
            expect(history.postes[0]).toMatchObject({ actualTotal: 400, insight: null });
        });
    });
});