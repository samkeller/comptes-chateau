import { describe, expect, it } from "vitest";
import { testDataSource } from "../../../tests/testDbSetup";
import { Account } from "../../../modules/accounts/entities/Account";
import BudgetService from "../../../modules/accounts/services/BudgetService";
import { budgetInsightsDemo } from "./budgetInsightsDemo";
import { runScenario } from "./runScenario";

const NOW = new Date(2026, 11, 24, 12);

async function demoInsights(): Promise<Record<string, string | null>> {
    const account = await testDataSource.getRepository(Account).findOneByOrFail({ label: "[Démo budget] Compte courant" });
    const history = await new BudgetService(testDataSource.manager).getBudgetHistory(account.id, NOW);
    return Object.fromEntries(history.postes.map((poste) => [poste.posteLabel, poste.insight]));
}

describe("budgetInsightsDemo scenario", () => {
    it("triggers each budget insight, and stays silent on the other postes", async () => {
        await runScenario(testDataSource.manager, budgetInsightsDemo, { now: NOW });

        expect(await demoInsights()).toEqual({
            Animaux: "overBudget",
            Cadeaux: "noBudget",
            Courses: "overBudget",
            Logement: null,
            Restaurants: "underBudget",
            Santé: "noBudget",
            Vacances: null,
            Épargne: null,
        });
    });

    it("can be replayed, then cleaned", async () => {
        await runScenario(testDataSource.manager, budgetInsightsDemo, { now: NOW });
        await runScenario(testDataSource.manager, budgetInsightsDemo, { now: NOW });
        expect(await testDataSource.getRepository(Account).countBy({ label: "[Démo budget] Compte courant" })).toBe(1);

        await runScenario(testDataSource.manager, budgetInsightsDemo, { now: NOW, cleanOnly: true });
        expect(await testDataSource.getRepository(Account).countBy({ label: "[Démo budget] Compte courant" })).toBe(0);
    });
});
