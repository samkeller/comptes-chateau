import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { USER_XP_ACTIONS } from "@chocosous/shared";
import { AccountLine } from "../entities/AccountLine";
import { User } from "../../core/entities/User";
import { UserXpLog } from "../../core/entities/UserXpLog";
import { TEST_ACCOUNT_ID, TEST_USER_ID, fixtures, testDataSource } from "../../../tests/testDbSetup";
import { createTestApp } from "../../../tests/testApp";

/**
 * Non-régression du bug de duplication (déc. 2026) : après une duplication, la modale
 * s'ouvrait sur la ligne d'origine. Les éditions suivantes réécrivaient donc une ligne
 * déjà vérifiée d'un mois passé (Virement Mariage, Commission Railway, Virement Alan),
 * puis la copie, restée avec les anciennes valeurs, était supprimée comme doublon.
 *
 * Ces tests rejouent ces parcours côté API : la duplication doit renvoyer la copie, et
 * toute action sur la copie (édition, suppression, nouvelle duplication) doit laisser
 * l'originale intacte.
 */

const accountId = TEST_ACCOUNT_ID;

type SaveBody = {
    label: string;
    dateOperation: string;
    dateValeur: string | null;
    debit: number;
    credit: number;
    isChecked: boolean;
    natureId?: number | null;
};

/** Vue comparable d'une ligne persistée (dates ramenées à AAAA-MM-JJ). */
type LineSnapshot = {
    label: string;
    debit: number;
    credit: number;
    dateOperation: string;
    isChecked: boolean;
    dateValeur: string | null;
    natureId: number | null;
};

let app: ReturnType<typeof createTestApp>;

async function createLine(body: SaveBody): Promise<number> {
    const response = await request(app).post(`/accounts/${accountId}/operations`).send(body);
    expect(response.status).toBe(200);
    return response.body.id;
}

async function duplicate(id: number): Promise<{ id: number; label: string; isChecked: boolean; dateValeur: string | null }> {
    const response = await request(app).post(`/accounts/${accountId}/operations/${id}/duplicate`);
    expect(response.status).toBe(200);
    return response.body;
}

async function update(id: number, body: SaveBody): Promise<void> {
    const response = await request(app).put(`/accounts/${accountId}/operations/${id}`).send(body);
    expect(response.status).toBe(200);
}

async function snapshot(id: number): Promise<LineSnapshot> {
    const line = await testDataSource.getRepository(AccountLine).findOneByOrFail({ id });
    return {
        label: line.label,
        debit: Number(line.debit),
        credit: Number(line.credit),
        dateOperation: String(line.dateOperation).slice(0, 10),
        isChecked: line.isChecked,
        dateValeur: line.dateValeur ? String(line.dateValeur).slice(0, 10) : null,
        natureId: line.natureId ?? null,
    };
}

/** Ligne de novembre déjà rapprochée, comme le « Virement Mariage » de 500 € en prod. */
const novemberCheckedTransfer: SaveBody = {
    label: "Virement Mariage",
    dateOperation: "2026-11-02",
    dateValeur: "2026-11-02",
    debit: 0,
    credit: 500,
    isChecked: true,
};

describe("Operation duplication - the original line is never modified (integration)", () => {
    beforeEach(async () => {
        const { default: accountScopedRoutes } = await import("./AccountScopedRoutes");
        app = createTestApp("/accounts/:accountId", accountScopedRoutes);
    });

    it("returns the copy: a new unchecked line with a suffixed label, the original untouched", async () => {
        const originalId = await createLine(novemberCheckedTransfer);
        const before = await snapshot(originalId);

        const copy = await duplicate(originalId);

        expect(copy.id).not.toBe(originalId);
        expect(copy.label).toBe("Virement Mariage (1)");
        expect(copy.isChecked).toBe(false);
        expect(copy.dateValeur).toBeNull();
        expect(await snapshot(originalId)).toEqual(before);
    });

    it("editing the returned copy for next month leaves the checked original in its month", async () => {
        const originalId = await createLine(novemberCheckedTransfer);
        const before = await snapshot(originalId);

        const copy = await duplicate(originalId);
        await update(copy.id, {
            label: "Virement Mariage",
            dateOperation: "2026-12-02",
            dateValeur: "2026-12-02",
            debit: 0,
            credit: 1000,
            isChecked: true,
        });

        expect(await snapshot(originalId)).toEqual(before);
        expect(await snapshot(copy.id)).toMatchObject({
            credit: 1000,
            dateOperation: "2026-12-02",
            isChecked: true,
            dateValeur: "2026-12-02",
        });
    });

    it("deleting the copy keeps the original (Commission Railway case)", async () => {
        const originalId = await createLine({
            label: "Commission Railway",
            dateOperation: "2026-11-06",
            dateValeur: "2026-11-06",
            debit: 0.10,
            credit: 0,
            isChecked: true,
        });
        const before = await snapshot(originalId);

        const copy = await duplicate(originalId);
        const deleteResponse = await request(app).delete(`/accounts/${accountId}/operations/${copy.id}`);

        expect(deleteResponse.status).toBe(204);
        expect(await snapshot(originalId)).toEqual(before);
        expect(await testDataSource.getRepository(AccountLine).findOneBy({ id: copy.id })).toBeNull();
    });

    it("successive duplications create distinct copies and leave the original intact (Virement Alan case)", async () => {
        const originalId = await createLine({
            label: "Virement Alan",
            dateOperation: "2026-11-03",
            dateValeur: "2026-11-02",
            debit: 0,
            credit: 7.16,
            isChecked: true,
        });
        const before = await snapshot(originalId);

        const copies = [];
        for (let i = 0; i < 4; i++) {
            copies.push(await duplicate(originalId));
        }

        expect(new Set([originalId, ...copies.map((copy) => copy.id)]).size).toBe(5);
        expect(copies.map((copy) => copy.label)).toEqual([
            "Virement Alan (1)",
            "Virement Alan (2)",
            "Virement Alan (3)",
            "Virement Alan (4)",
        ]);
        expect(await snapshot(originalId)).toEqual(before);
    });

    it("duplicating a copy does not modify the copy nor the original", async () => {
        const originalId = await createLine(novemberCheckedTransfer);
        const originalBefore = await snapshot(originalId);
        const firstCopy = await duplicate(originalId);
        const firstCopyBefore = await snapshot(firstCopy.id);

        const secondCopy = await duplicate(firstCopy.id);

        expect(secondCopy.id).not.toBe(firstCopy.id);
        expect(secondCopy.label).toBe("Virement Mariage (2)");
        expect(await snapshot(originalId)).toEqual(originalBefore);
        expect(await snapshot(firstCopy.id)).toEqual(firstCopyBefore);
    });

    it("grants the duplication XP to the user, once per duplication", async () => {
        const originalId = await createLine(novemberCheckedTransfer);
        const xpLogs = testDataSource.getRepository(UserXpLog);
        const users = testDataSource.getRepository(User);
        const xpBefore = (await users.findOneByOrFail({ id: TEST_USER_ID })).totalXp;

        await duplicate(originalId);

        const duplicationXp = USER_XP_ACTIONS.ACCOUNT_LINE_OPERATION_DUPLICATED.xp;
        expect(duplicationXp).toBeLessThan(USER_XP_ACTIONS.ACCOUNT_LINE_OPERATION_CREATED.xp);
        expect((await users.findOneByOrFail({ id: TEST_USER_ID })).totalXp).toBe(xpBefore + duplicationXp);
        expect(await xpLogs.countBy({ action: "ACCOUNT_LINE_OPERATION_DUPLICATED" })).toBe(1);
    });

    it("splitting a payment by editing the copy keeps the card line (meal voucher case)", async () => {
        const card = await fixtures.natures.create({ label: "Carte", isHorsCompte: false });
        const mealVoucher = await fixtures.natures.create({ label: "Ticket resto", isHorsCompte: true });
        const cardLineId = await createLine({
            label: "Picard",
            dateOperation: "2026-11-14",
            dateValeur: "2026-11-14",
            debit: 8.56,
            credit: 0,
            isChecked: true,
            natureId: card.id,
        });
        const before = await snapshot(cardLineId);

        const copy = await duplicate(cardLineId);
        await update(copy.id, {
            label: "Picard",
            dateOperation: "2026-11-14",
            dateValeur: "2026-11-14",
            debit: 25,
            credit: 0,
            isChecked: true,
            natureId: mealVoucher.id,
        });

        expect(await snapshot(cardLineId)).toEqual(before);
        expect(await snapshot(copy.id)).toMatchObject({ debit: 25, natureId: mealVoucher.id });
    });
});
