import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RecurringExpenseService from "./RecurringExpenseService";
import { RecurringExpense, RecurringExpenseFrequency } from "../entities/RecurringExpense";
import { TEST_ACCOUNT_ID, TEST_USER_ID, testDataSource, fixtures } from "../../../tests/testDbSetup";
import { User } from "../../core/entities/User";

const NOW = new Date("2026-09-11");

describe("RecurringExpenseService", () => {
    let service: RecurringExpenseService;

    beforeEach(async () => {
        service = new RecurringExpenseService(testDataSource.manager);

        const userRepo = testDataSource.getRepository(User);
        const user = await userRepo.findOne({
            where: { id: TEST_USER_ID },
        });

        if (user) {
            user.totalXp = 0;
            await userRepo.save(user);
        }

        // On fake uniquement Date.
        // Les timers réels restent disponibles pour TypeORM / SQLite.
        vi.useFakeTimers({
            toFake: ["Date"],
            now: NOW,
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("awards XP when creating a recurring expense", async () => {
        await service.save(
            {
                label: "Abonnement salle",
                solde: 29.99,
                isActive: true,
                nextOccurrence: "2026-10-01",
                frequency: RecurringExpenseFrequency.MONTHLY,
                natureId: null,
                posteId: null,
            },
            TEST_ACCOUNT_ID,
            TEST_USER_ID,
        );

        const user = await testDataSource.getRepository(User).findOne({
            where: { id: TEST_USER_ID },
        });

        expect(user?.totalXp).toBe(100);
    });

    it("does not award XP when updating a recurring expense", async () => {
        await fixtures.recurringExpenses.create({
            id: 1,
            accountId: TEST_ACCOUNT_ID,
            label: "Abonnement salle",
            solde: 31.99,
            nextOccurrence: new Date("2026-10-01"),
            frequency: RecurringExpenseFrequency.MONTHLY,
        });

        await service.save(
            {
                id: 1,
                label: "Abonnement salle",
                solde: 31.99,
                isActive: true,
                nextOccurrence: "2026-10-01",
                frequency: RecurringExpenseFrequency.MONTHLY,
                natureId: null,
                posteId: null,
            },
            TEST_ACCOUNT_ID,
            TEST_USER_ID,
        );

        const user = await testDataSource.getRepository(User).findOne({
            where: { id: TEST_USER_ID },
        });

        expect(user?.totalXp).toBe(0);
    });

    it("counts monthly occurrences from the next scheduled date until the forecast horizon", async () => {
        const horizon = new Date("2026-12-31");

        await fixtures.recurringExpenses.createEach([
            {
                label: "Loyer",
                solde: -100,
                // 15/09, 15/10, 15/11, 15/12
                nextOccurrence: new Date("2026-09-15"),
                frequency: RecurringExpenseFrequency.MONTHLY,
                accountId: TEST_ACCOUNT_ID,
            },
            {
                label: "Abonnement",
                solde: -50,
                // 22/09, 22/10, 22/11, 22/12
                nextOccurrence: new Date("2026-09-22"),
                frequency: RecurringExpenseFrequency.MONTHLY,
                accountId: TEST_ACCOUNT_ID,
            },
        ] as RecurringExpense[]);

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // Loyer : 4 × 100 = +400
        // Abonnement : 4 × 50 = +200
        expect(total).toBe(-600);
    });

    it("treats positive recurring income as a negative cash impact on the balance forecast", async () => {
        const expenseOccurrence = new Date("2026-09-16");
        const incomeOccurrence = new Date("2026-09-26");
        const horizon = new Date("2026-10-27");

        await fixtures.recurringExpenses.createEach([
            {
                label: "Loyer",
                solde: -100,
                // 16/09 puis 16/10
                nextOccurrence: expenseOccurrence,
                frequency: RecurringExpenseFrequency.MONTHLY,
                accountId: TEST_ACCOUNT_ID,
            },
            {
                label: "Remboursement",
                solde: 30,
                // 26/09 puis 26/10
                nextOccurrence: incomeOccurrence,
                frequency: RecurringExpenseFrequency.MONTHLY,
                accountId: TEST_ACCOUNT_ID,
            },
        ] as RecurringExpense[]);

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // Dépenses : 2 × -100 = -200
        // Revenus : 2 × +30 = 60
        // Total : -140
        expect(total).toBe(-140);
    });

    it("[simulateFutureRecurrent()] includes the recurring expense occurring on the last day of the current month", async () => {
        const endOfMonth = new Date("2026-09-30");

        await fixtures.recurringExpenses.create({
            label: "Loyer",
            solde: -100,
            nextOccurrence: endOfMonth,
            frequency: RecurringExpenseFrequency.MONTHLY,
            accountId: TEST_ACCOUNT_ID,
        });

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            endOfMonth,
        );

        expect(total).toBe(-100);
    });

    it("[simulateFutureRecurrent()] includes all monthly occurrences until the end of the month three months later", async () => {
        const firstOccurrence = new Date("2026-09-30");
        const horizon = new Date("2026-12-31");

        await fixtures.recurringExpenses.create({
            label: "Loyer",
            solde: -100,
            nextOccurrence: firstOccurrence,
            frequency: RecurringExpenseFrequency.MONTHLY,
            accountId: TEST_ACCOUNT_ID,
        });

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // 30/09, 31/10, 30/11, 31/12
        expect(total).toBe(-400);
    });

    it("[simulateFutureRecurrent()] does not include the occurrence after the forecast horizon", async () => {
        const firstOccurrence = new Date("2026-09-29");
        const horizon = new Date("2027-01-01");

        await fixtures.recurringExpenses.create({
            label: "Loyer",
            solde: -100,
            nextOccurrence: firstOccurrence,
            frequency: RecurringExpenseFrequency.MONTHLY,
            accountId: TEST_ACCOUNT_ID,
        });

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // 30/09, 31/10, 30/11, 30/12
        expect(total).toBe(-400);
    });

    it("[simulateFutureRecurrent()] includes an occurrence exactly on the forecast horizon", async () => {
        const firstOccurrence = new Date("2026-09-30");
        const horizon = new Date("2026-12-31");

        await fixtures.recurringExpenses.create({
            label: "Loyer",
            solde: -100,
            nextOccurrence: firstOccurrence,
            frequency: RecurringExpenseFrequency.MONTHLY,
            accountId: TEST_ACCOUNT_ID,
        });

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // 30/09, 31/10, 30/11, 31/12
        expect(total).toBe(-400);
    });

    it("[simulateFutureRecurrent()] preserves the existing sign convention", async () => {
        const firstOccurrence = new Date("2026-09-30");
        const horizon = new Date("2026-12-31");

        await fixtures.recurringExpenses.createEach([
            {
                label: "Loyer",
                solde: -100,
                nextOccurrence: firstOccurrence,
                frequency: RecurringExpenseFrequency.MONTHLY,
                accountId: TEST_ACCOUNT_ID,
            },
            {
                label: "Salaire",
                solde: 2000,
                nextOccurrence: firstOccurrence,
                frequency: RecurringExpenseFrequency.MONTHLY,
                accountId: TEST_ACCOUNT_ID,
            },
        ] as RecurringExpense[]);

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // Dépenses : 4 × -100 = -400
        // Revenus : 4 × +2000 = +8000
        // Total : 7600
        expect(total).toBe(7600);
    });

    it("skipNextOccurrence advances nextOccurrence by one period without creating an operation", async () => {
        await fixtures.recurringExpenses.create({
            id: 1,
            accountId: TEST_ACCOUNT_ID,
            label: "Loyer",
            solde: -850,
            nextOccurrence: new Date("2026-09-15"),
            frequency: RecurringExpenseFrequency.MONTHLY,
        });

        await service.skipNextOccurrence(TEST_ACCOUNT_ID, 1);

        const updated = await testDataSource.getRepository(RecurringExpense).findOneByOrFail({ id: 1 });
        expect(updated.nextOccurrence).toBe("2026-10-15");
    });

    it("[simulateFutureRecurrent()] calculates quarterly occurrences using calendar months", async () => {
        const firstOccurrence = new Date("2026-09-30");
        const horizon = new Date("2027-06-30");

        await fixtures.recurringExpenses.create({
            label: "Assurance",
            solde: -300,
            nextOccurrence: firstOccurrence,
            frequency: RecurringExpenseFrequency.QUARTERLY,
            accountId: TEST_ACCOUNT_ID,
        });

        const total = await service.simulateFutureRecurrent(
            TEST_ACCOUNT_ID,
            horizon,
        );

        // 30/09, 31/12, 31/03, 30/06
        expect(total).toBe(-1200);
    });
});