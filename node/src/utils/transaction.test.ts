import { describe, expect, it, vi } from "vitest";
import type { EntityManager } from "typeorm";
import { testDataSource } from "../tests/testDbSetup";
import { afterCommit, runInTransaction } from "./transaction";

function fakeManager(isTransactionActive: boolean | undefined) {
    const transaction = vi.fn(async (work: (manager: EntityManager) => Promise<unknown>) => work(manager));
    const manager = {
        queryRunner: isTransactionActive === undefined ? undefined : { isTransactionActive },
        transaction,
    } as unknown as EntityManager;
    return { manager, transaction };
}

describe("runInTransaction", () => {
    it("réutilise la transaction active sans en ouvrir une nouvelle", async () => {
        const { manager, transaction } = fakeManager(true);

        const result = await runInTransaction(manager, async (m) => (m === manager ? "ok" : "ko"));

        expect(result).toBe("ok");
        expect(transaction).not.toHaveBeenCalled();
    });

    it("ouvre une transaction quand aucune n'est active", async () => {
        const { manager, transaction } = fakeManager(undefined);

        await runInTransaction(manager, async () => "ok");

        expect(transaction).toHaveBeenCalledTimes(1);
    });

    it("ouvre une transaction quand le query runner n'a pas de transaction active", async () => {
        const { manager, transaction } = fakeManager(false);

        await runInTransaction(manager, async () => "ok");

        expect(transaction).toHaveBeenCalledTimes(1);
    });

    it("propage les erreurs de la transaction englobante", async () => {
        const { manager } = fakeManager(true);

        await expect(runInTransaction(manager, async () => {
            throw new Error("boom");
        })).rejects.toThrow("boom");
    });
});

describe("afterCommit", () => {
    it("attend la fin de la transaction englobante", async () => {
        const effect = vi.fn();

        await runInTransaction(testDataSource.manager, async (manager) => {
            await runInTransaction(manager, async (inner) => afterCommit(inner, effect));
            expect(effect).not.toHaveBeenCalled();
        });

        expect(effect).toHaveBeenCalledTimes(1);
    });

    it("abandonne l'effet si la transaction est annulée", async () => {
        const effect = vi.fn();

        await expect(runInTransaction(testDataSource.manager, async (manager) => {
            afterCommit(manager, effect);
            throw new Error("boom");
        })).rejects.toThrow("boom");

        expect(effect).not.toHaveBeenCalled();
    });

    it("déclenche l'effet immédiatement hors transaction", () => {
        const effect = vi.fn();

        afterCommit(testDataSource.manager, effect);

        expect(effect).toHaveBeenCalledTimes(1);
    });
});
