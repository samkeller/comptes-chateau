import { parseISO } from "date-fns";
import { beforeAll, describe, expect, it } from "vitest";
import type { Repository } from "typeorm";
import type { BanquePostaleImportPayload } from "@chocosous/shared";
import { TEST_ACCOUNT_ID, TEST_USER_ID, fixtures, testDataSource } from "../../../tests/testDbSetup";
import AccountLineService from "../../accounts/services/AccountLineService";
import BanquePostaleService from "./BanquePostaleService";
import { BanquePostaleOperationImport } from "../entities/BanquePostaleImport";

describe("BanquePostaleService.import", () => {
    let banquePostaleService: BanquePostaleService;
    let banquePostaleImportRepo: Repository<BanquePostaleOperationImport>;

    beforeAll(() => {
        banquePostaleService = new BanquePostaleService(testDataSource.manager);

        banquePostaleImportRepo = testDataSource.manager.getRepository(BanquePostaleOperationImport);
    });

    const createPayload = (
        overrides: Partial<BanquePostaleImportPayload> = {}
    ): BanquePostaleImportPayload => ({
        accountId: 1,
        accountNumber: "123456789",
        type: "COURANT",
        balance: 1000,
        exportDate: "2026-09-08",
        operations: [],
        ...overrides,
    });

    const createUncheckedAccountLine = async ({
        dateOperation = "2026-09-08",
        debit = 25.5,
        credit = 0,
        label = "Test operation",
        accountId = TEST_ACCOUNT_ID,
    }: {
        dateOperation?: string;
        debit?: number;
        credit?: number;
        accountId?: number;
        label?: string;
    } = {}) => {
        return fixtures.accountLines.create({ accountId, dateOperation: parseISO(dateOperation), debit, credit, label });
    };

    it("should create new Banque Postale operations", async () => {
        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-01",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                    {
                        dateOperation: "2026-09-02",
                        label: "NETFLIX",
                        amount: -15.99,
                        rowNumber: 2,
                    },
                ],
            })
        );

        const operations = await banquePostaleImportRepo.find();

        expect(result.linesProcessed).toBe(2);
        expect(result.linesCreated).toBe(2);
        expect(result.linesSkipped).toBe(0);

        expect(operations).toHaveLength(2);

        expect(operations[0].accountId).toBe(1);
        expect(operations[0].label).toBe("CARREFOUR");
        expect(operations[0].amount).toBe(-25.5);

        expect(operations[1].label).toBe("NETFLIX");
        expect(operations[1].amount).toBe(-15.99);
    });

    it("should skip operations that have already been imported", async () => {
        const payload = createPayload({
            operations: [
                {
                    dateOperation: "2026-09-01",
                    label: "CARREFOUR",
                    amount: -25.5,
                    rowNumber: 1,
                },
            ],
        });

        const firstImport = await banquePostaleService.import(payload);

        expect(firstImport.linesCreated).toBe(1);
        expect(firstImport.linesSkipped).toBe(0);

        const secondImport = await banquePostaleService.import(payload);

        const operations = await banquePostaleImportRepo.find();

        expect(secondImport.linesProcessed).toBe(1);
        expect(secondImport.linesCreated).toBe(0);
        expect(secondImport.linesSkipped).toBe(1);

        expect(operations).toHaveLength(1);
    });

    it("should persist identical operations as distinct occurrences and skip them on re-import", async () => {
        const duplicateOperation = {
            dateOperation: "2026-09-01",
            label: "PAIEMENT CARTE",
            amount: -25.5,
            rowNumber: 1,
        };
        const payload = createPayload({
            operations: [
                duplicateOperation,
                { ...duplicateOperation, rowNumber: 2 },
            ],
        });

        const firstImport = await banquePostaleService.import(payload);
        const secondImport = await banquePostaleService.import(payload);
        const operations = await banquePostaleImportRepo.find({
            where: { label: duplicateOperation.label },
        });

        expect(firstImport.linesCreated).toBe(2);
        expect(secondImport.linesCreated).toBe(0);
        expect(secondImport.linesSkipped).toBe(2);
        expect(operations).toHaveLength(2);
        expect(new Set(operations.map((operation) => operation.compositeExternalId)).size).toBe(2);
    });

    it("should return a matched candidate when exactly one operation matches", async () => {
        const accountLine = await createUncheckedAccountLine({
            dateOperation: "2026-09-08",
            debit: 25.5,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                ],
            })
        );

        expect(result.matched).toHaveLength(1);
        expect(result.ambiguous).toHaveLength(0);

        expect(result.matched[0]).toMatchObject({
            type: "matched",
            accountLineId: accountLine.id,
            candidate: {
                accountId: 1,
                label: "CARREFOUR",
                amount: -25.5,
                dateOperation: "2026-09-08",
            },
        });
    });

    it("should assign an import candidate to at most one account line", async () => {
        const firstLine = await createUncheckedAccountLine();
        const secondLine = await createUncheckedAccountLine({ label: "Second operation" });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [{
                    dateOperation: "2026-09-08",
                    label: "CARREFOUR",
                    amount: -25.5,
                    rowNumber: 1,
                }],
            })
        );

        expect(result.matched).toHaveLength(1);
        expect([firstLine.id, secondLine.id]).toContain(result.matched[0].accountLineId);
        expect(result.ambiguous).toHaveLength(0);
    });

    it("should remove reserved candidates from overlapping ambiguous matches", async () => {
        const singleCandidateLine = await createUncheckedAccountLine({ dateOperation: "2026-09-06" });
        const initiallyAmbiguousLine = await createUncheckedAccountLine({
            dateOperation: "2026-09-08",
            label: "Second operation",
        });

        const result = await banquePostaleService.import(createPayload({
            operations: [
                {
                    dateOperation: "2026-09-08",
                    label: "CARREFOUR",
                    amount: -25.5,
                    rowNumber: 1,
                },
                {
                    dateOperation: "2026-09-10",
                    label: "CARREFOUR BIS",
                    amount: -25.5,
                    rowNumber: 2,
                },
            ],
        }));

        expect(result.matched).toHaveLength(2);
        expect(result.matched).toEqual(expect.arrayContaining([
            expect.objectContaining({ accountLineId: singleCandidateLine.id }),
            expect.objectContaining({ accountLineId: initiallyAmbiguousLine.id }),
        ]));
        expect(result.ambiguous).toHaveLength(0);
    });

    it("should exclude an already-linked operation from candidates on re-import", async () => {
        const accountLine = await createUncheckedAccountLine();
        const payload = createPayload({
            operations: [{
                dateOperation: "2026-09-08",
                label: "CARREFOUR",
                amount: -25.5,
                rowNumber: 1,
            }],
        });
        await banquePostaleService.import(payload);
        const importedOperation = await banquePostaleImportRepo.findOneByOrFail({ label: "CARREFOUR" });
        importedOperation.accountLineId = accountLine.id;
        await banquePostaleImportRepo.save(importedOperation);

        const result = await banquePostaleService.import(payload);

        expect(result.linesSkipped).toBe(1);
        expect(result.matched).toHaveLength(0);
        expect(result.ambiguous).toHaveLength(0);
    });

    it("should reject selecting one import operation for multiple account lines", async () => {
        const firstLine = await createUncheckedAccountLine();
        const secondLine = await createUncheckedAccountLine({ label: "Second operation" });
        await banquePostaleService.import(createPayload({
            operations: [{
                dateOperation: "2026-09-08",
                label: "CARREFOUR",
                amount: -25.5,
                rowNumber: 1,
            }],
        }));
        const importedOperation = await banquePostaleImportRepo.findOneByOrFail({ label: "CARREFOUR" });
        const selectedLines = [firstLine, secondLine].map((line) => ({
            id: line.id,
            isChecked: true as const,
            dateValeur: new Date("2026-09-08"),
            banquePostaleExternalId: importedOperation.compositeExternalId,
        }));

        await expect(banquePostaleService.linkAccountLines(selectedLines, TEST_ACCOUNT_ID)).rejects.toMatchObject({
            code: "BANQUE_POSTALE_OPERATION_ALREADY_SELECTED",
            statusCode: 400,
        });
        expect((await banquePostaleImportRepo.findOneByOrFail({ id: importedOperation.id })).accountLineId).toBeNull();
    });

    it("should return ambiguous when multiple operations match", async () => {
        const accountLine = await createUncheckedAccountLine({
            dateOperation: "2026-09-08",
            debit: 25.5,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR 1",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR 2",
                        amount: -25.5,
                        rowNumber: 2,
                    },
                ],
            })
        );

        expect(result.matched).toHaveLength(0);
        expect(result.ambiguous).toHaveLength(1);

        expect(result.ambiguous[0]).toMatchObject({
            type: "ambiguous",
            accountLineId: accountLine.id,
        });

        expect(result.ambiguous[0].candidates).toHaveLength(2);

        expect(result.ambiguous[0].candidates).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    label: "CARREFOUR 1",
                    amount: -25.5,
                }),
                expect.objectContaining({
                    label: "CARREFOUR 2",
                    amount: -25.5,
                }),
            ])
        );
    });

    it("should not match when the amount is different", async () => {
        await createUncheckedAccountLine({
            dateOperation: "2026-09-08",
            debit: 30,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                ],
            })
        );

        expect(result.matched).toHaveLength(0);
        expect(result.ambiguous).toHaveLength(0);
    });

    it("should not match when the date is outside the two-day range", async () => {
        await createUncheckedAccountLine({
            dateOperation: "2026-09-08",
            debit: 25.5,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-04",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                ],
            })
        );

        expect(result.matched).toHaveLength(0);
        expect(result.ambiguous).toHaveLength(0);
    });

    it("should match when the date is exactly two days before", async () => {
        const accountLine = await createUncheckedAccountLine({
            dateOperation: "2026-09-08",
            debit: 25.5,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-06",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                ],
            })
        );

        expect(result.matched).toHaveLength(1);
        expect(result.matched[0].accountLineId).toBe(accountLine.id);
    });

    it("should match when the date is exactly two days after", async () => {
        const accountLine = await createUncheckedAccountLine({
            dateOperation: "2026-09-06",
            debit: 25.5,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                operations: [
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                ],
            })
        );

        expect(result.matched).toHaveLength(1);
        expect(result.matched[0].accountLineId).toBe(accountLine.id);
    });

    it("should not match an operation from another account", async () => {
        const newAccount = await fixtures.accounts.create({ label: "New Account" });

        const accountLine = await createUncheckedAccountLine({
            accountId: newAccount.id,
            dateOperation: "2026-09-08",
            debit: 25.5,
            credit: 0,
        });

        const result = await banquePostaleService.import(
            createPayload({
                accountId: TEST_ACCOUNT_ID,
                operations: [
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 1,
                    },
                ],
            })
        );

        expect(newAccount.id).not.toBe(TEST_ACCOUNT_ID);
        expect(accountLine.accountId).toBe(newAccount.id);

        expect(result.matched).toHaveLength(0);
        expect(result.ambiguous).toHaveLength(0);
    });


    it("should preserve operation metadata", async () => {
        await banquePostaleService.import(
            createPayload({
                accountNumber: "FR123456789",
                type: "COURANT",
                balance: 1523.45,
                exportDate: "2026-09-08",
                operations: [
                    {
                        dateOperation: "2026-09-08",
                        label: "CARREFOUR",
                        amount: -25.5,
                        rowNumber: 42,
                    },
                ],
            })
        );

        const operation = await banquePostaleImportRepo.findOne({
            where: {
                label: "CARREFOUR",
            },
        });

        expect(operation).toBeDefined();
        expect(operation!.rowNumber).toBe(42);

        expect(operation!.metadata).toMatchObject({
            accountNumber: "FR123456789",
            type: "COURANT",
            balance: 1523.45,
            exportDate: "2026-09-08",
        });
    });

    describe("missing operations", () => {
        const cardPayment = { dateOperation: "2026-09-08", label: "CARREFOUR", amount: -25.5, rowNumber: 1 };

        it("should return the operations without any equivalent account line", async () => {
            await createUncheckedAccountLine();

            const result = await banquePostaleService.import(createPayload({
                operations: [cardPayment, { ...cardPayment, label: "MAGASIN U", amount: -12.3, rowNumber: 2 }],
            }));

            expect(result.matched).toHaveLength(1);
            expect(result.missing.map((operation) => operation.label)).toEqual(["MAGASIN U"]);
        });

        it("should not report ambiguous candidates as missing", async () => {
            await createUncheckedAccountLine();

            const result = await banquePostaleService.import(createPayload({
                operations: [cardPayment, { ...cardPayment, label: "CARREFOUR BIS", rowNumber: 2 }],
            }));

            expect(result.ambiguous).toHaveLength(1);
            expect(result.missing).toEqual([]);
        });

        it("should ignore one operation per line already checked by hand, by operation or value date", async () => {
            await fixtures.accountLines.create({
                accountId: TEST_ACCOUNT_ID, debit: 25.5, isChecked: true,
                dateOperation: parseISO("2026-09-01"), dateValeur: parseISO("2026-09-08"),
            });

            const result = await banquePostaleService.import(createPayload({
                operations: [cardPayment, { ...cardPayment, label: "CARREFOUR BIS", rowNumber: 2 }],
            }));

            expect(result.missing.map((operation) => operation.label)).toEqual(["CARREFOUR BIS"]);
        });

        it("should reassign checked lines rather than report an operation already entered", async () => {
            for (const date of ["2026-09-09", "2026-09-06"]) {
                await fixtures.accountLines.create({
                    accountId: TEST_ACCOUNT_ID, debit: 25.5, isChecked: true,
                    dateOperation: parseISO(date), dateValeur: parseISO(date),
                });
            }

            const result = await banquePostaleService.import(createPayload({
                operations: [cardPayment, { ...cardPayment, dateOperation: "2026-09-10", rowNumber: 2 }],
            }));

            expect(result.missing).toEqual([]);
        });

        it("should not let one checked line hide operations from separate imports", async () => {
            await fixtures.accountLines.create({
                accountId: TEST_ACCOUNT_ID, debit: 25.5, isChecked: true,
                dateOperation: parseISO("2026-09-09"), dateValeur: parseISO("2026-09-09"),
            });
            const first = createPayload({ operations: [cardPayment] });
            const second = createPayload({ operations: [{ ...cardPayment, dateOperation: "2026-09-10" }] });

            expect((await banquePostaleService.import(first)).missing).toEqual([]);
            expect((await banquePostaleService.import(second)).missing.map(({ dateOperation }) => dateOperation)).toEqual(["2026-09-10"]);
            // Le résultat ne dépend pas de l'ordre ni du nombre d'imports.
            expect((await banquePostaleService.import(first)).missing).toEqual([]);
        });

        it("should report the candidate left aside once the ambiguous choice is validated", async () => {
            const line = await createUncheckedAccountLine();
            const payload = createPayload({
                operations: [cardPayment, { ...cardPayment, label: "CARREFOUR BIS", rowNumber: 2 }],
            });
            const { ambiguous } = await banquePostaleService.import(payload);

            await new AccountLineService(testDataSource.manager).checkBatch([{
                id: line.id, isChecked: true, dateValeur: "2026-09-08",
                banquePostaleExternalId: ambiguous[0].candidates[0].compositeExternalId,
            }], TEST_ACCOUNT_ID, TEST_USER_ID);

            expect((await banquePostaleService.import(payload)).missing.map(({ id }) => id)).toEqual([ambiguous[0].candidates[1].id]);
        });

        it("should link the created line to its operation, even among identical ones, and refuse to create it twice", async () => {
            const payload = createPayload({ operations: [cardPayment, { ...cardPayment, rowNumber: 2 }] });
            const { missing } = await banquePostaleService.import(payload);
            expect(missing).toHaveLength(2);
            const operation = {
                label: "Courses", dateOperation: "2026-09-08", dateValeur: "2026-09-08", isChecked: true, debit: 25.5, credit: 0,
                banquePostaleExternalId: missing[1].compositeExternalId,
            };
            const accountLineService = new AccountLineService(testDataSource.manager);

            const line = await accountLineService.save(operation, TEST_ACCOUNT_ID, TEST_USER_ID);

            const linked = await banquePostaleImportRepo.findOneByOrFail({ id: missing[1].id });
            expect(linked.accountLineId).toBe(line.id);
            expect((await banquePostaleService.import(payload)).missing.map(({ id }) => id)).toEqual([missing[0].id]);
            await expect(accountLineService.save(operation, TEST_ACCOUNT_ID, TEST_USER_ID))
                .rejects.toMatchObject({ code: "BANQUE_POSTALE_OPERATION_NOT_FOUND" });
        });
    });
});
