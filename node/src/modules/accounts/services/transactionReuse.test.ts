import type { EntityManager } from "typeorm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtures, TEST_ACCOUNT_ID, TEST_USER_ID, testDataSource } from "../../../tests/testDbSetup";
import { xpEventBus } from "../../core/events/XpEventBus";
import UserXpService from "../../core/services/UserXpService";
import BanquePostaleService from "../../externals/service/BanquePostaleService";
import { AccountLine } from "../entities/AccountLine";
import { AccountLineNature } from "../entities/AccountLineNature";
import { AccountLinePoste } from "../entities/AccountLinePoste";
import AccountLineService from "./AccountLineService";
import NatureService from "./NatureService";
import PosteService from "./PosteService";

const OPERATION = { label: "Courses", dateOperation: "2026-03-18", debit: 25, credit: 0 };

/**
 * Exécute `work` dans une transaction et vérifie que les services n'en ouvrent pas d'autre :
 * ni indépendante (`AppDataSource.transaction`), ni imbriquée (pg-mem refuse les SAVEPOINT).
 */
async function inSingleTransaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    const openTransaction = vi.spyOn(testDataSource, "transaction");
    const result = await testDataSource.transaction(work);
    expect(openTransaction).toHaveBeenCalledTimes(1);
    return result;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("services called from an existing transaction", () => {
    it("saves, checks, duplicates and deletes an operation", async () => {
        await inSingleTransaction(async (manager) => {
            const service = new AccountLineService(manager);
            const line = await service.save(OPERATION, TEST_ACCOUNT_ID, TEST_USER_ID);
            await service.checkBatch([{ id: line.id, isChecked: true, dateValeur: "2026-03-19" }], TEST_ACCOUNT_ID, TEST_USER_ID);
            await service.duplicateLine(TEST_ACCOUNT_ID, line.id, TEST_USER_ID);
            await service.delete(line.id, TEST_ACCOUNT_ID);
        });

        const remaining = await testDataSource.getRepository(AccountLine).find();
        expect(remaining.map((line) => line.label)).toEqual(["Courses (1)"]);
    });

    it("deletes a nature and a poste", async () => {
        const nature = await fixtures.natures.create();
        const poste = await fixtures.postes.create({ accountId: TEST_ACCOUNT_ID });

        await inSingleTransaction(async (manager) => {
            await new NatureService(manager).delete(nature.id);
            await new PosteService(manager).delete(poste.id, TEST_ACCOUNT_ID);
        });

        expect(await testDataSource.getRepository(AccountLineNature).count()).toBe(0);
        expect(await testDataSource.getRepository(AccountLinePoste).count()).toBe(0);
    });

    it("imports Banque Postale operations", async () => {
        const result = await inSingleTransaction((manager) => new BanquePostaleService(manager).import({
            accountId: TEST_ACCOUNT_ID,
            accountNumber: "123",
            type: "CCP",
            balance: 0,
            exportDate: "2026-03-20",
            operations: [{ dateOperation: "2026-03-18", label: "CARREFOUR", amount: -25, rowNumber: 1 }],
        }));

        expect(result.linesCreated).toBe(1);
    });
});

describe("XP earned with an operation", () => {
    it("is written in the same transaction as the operation", async () => {
        const addXp = vi.spyOn(UserXpService.prototype, "addXPForUser");
        const service = new AccountLineService();

        const line = await service.save(OPERATION, TEST_ACCOUNT_ID, TEST_USER_ID);
        await service.checkBatch([{ id: line.id, isChecked: true, dateValeur: "2026-03-19" }], TEST_ACCOUNT_ID, TEST_USER_ID);

        expect(addXp.mock.calls.map(([, action]) => action)).toEqual([
            "ACCOUNT_LINE_OPERATION_CREATED",
            "ACCOUNT_LINE_OPERATION_VALIDATED",
        ]);
        // Le manager global n'a pas de query runner ; celui d'une transaction en a toujours un.
        for (const xpService of addXp.mock.contexts) {
            expect(xpService["manager"].queryRunner).toBeDefined();
        }
    });

    it("is not announced when the operation is cancelled", async () => {
        const emit = vi.spyOn(xpEventBus, "emit");

        await expect(new AccountLineService().save(
            { ...OPERATION, banquePostaleExternalId: "inconnu" }, TEST_ACCOUNT_ID, TEST_USER_ID
        )).rejects.toMatchObject({ code: "BANQUE_POSTALE_OPERATION_NOT_FOUND" });

        expect(emit).not.toHaveBeenCalled();
    });
});
