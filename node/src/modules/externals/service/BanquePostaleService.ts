import type {
    BanquePostaleAmbiguousResultPayload,
    BanquePostaleImportPayload,
    BanquePostaleImportResultPayload,
    BanquePostaleMatchedResultPayload,
    BanquePostaleOperationImportDto,
    OperationBatchCheckOutput
} from "@chocosous/shared";
import { addDays, differenceInCalendarDays, parseISO, subDays } from "date-fns";
import { Between, EntityManager, In, IsNull, Repository } from "typeorm";
import { AppDataSource } from "../../../db/dataSource";
import { normalizeApiDateInput } from "../../../utils/ApiDateUtils";
import { AccountLine } from "../../accounts/entities/AccountLine";
import AccountLineService from "../../accounts/services/AccountLineService";
import UserXpService from "../../core/services/UserXpService";
import { BanquePostaleOperationImport } from "../entities/BanquePostaleImport";
import { toBanquePostaleOperationDto } from "../mappers/BanquePostaleOperationImportMapper";
import { badRequest, internalServerError, notFound } from "../../../utils/AppError";
import { runInTransaction } from "../../../utils/transaction";
import { formatApiDate } from "../../../utils/DateUtils";
import { findUnmatched } from "../utils/findUnmatched";

/** Écart toléré entre la date d'une opération saisie et celle du relevé bancaire. */
const MATCHING_WINDOW_DAYS = 2;

export default class BanquePostaleService {
    private banquePostaleImportRepository: Repository<BanquePostaleOperationImport>;
    private accountLineService: AccountLineService;
    private userXpService: UserXpService;

    constructor(private readonly manager: EntityManager = AppDataSource.manager) {
        this.banquePostaleImportRepository = manager.getRepository(BanquePostaleOperationImport);
        this.accountLineService = new AccountLineService(manager);
        this.userXpService = new UserXpService(manager);
    }

    async import(data: BanquePostaleImportPayload): Promise<BanquePostaleImportResultPayload> {
        return runInTransaction(this.manager, async (entityManager) => {
            const transactionService = new BanquePostaleService(entityManager);
            const { accountId, accountNumber, type, balance, exportDate } = data;
            const newBanquePostaleOperations: Omit<BanquePostaleOperationImport, "id" | "createdAt" | "account">[] = [];
            const otherImportedOperations: BanquePostaleOperationImportDto[] = [];
            const availableExistingOperations: BanquePostaleOperationImportDto[] = [];
            const occurrenceByIdentity = new Map<string, number>();

            for (const operation of data.operations) {
                // Deux opérations bancaires peuvent légitimement avoir les mêmes date,
                // libellé et montant. Leur rang parmi les occurrences identiques permet
                // de les distinguer tout en retrouvant les mêmes lignes au réimport.
                const transactionIdentity = transactionService.buildTransactionIdentity(
                    accountId,
                    operation.dateOperation,
                    operation.label,
                    operation.amount
                );
                const occurrence = (occurrenceByIdentity.get(transactionIdentity) ?? 0) + 1;
                occurrenceByIdentity.set(transactionIdentity, occurrence);
                const compositeExternalId = transactionService.buildCompositeExternalId(
                    transactionIdentity,
                    occurrence
                );
                const existingOperation = await transactionService.findByCompositeExternalId(compositeExternalId);
                if (!existingOperation) {
                    newBanquePostaleOperations.push({
                        accountId,
                        compositeExternalId,
                        dateOperation: operation.dateOperation,
                        label: operation.label,
                        amount: operation.amount,
                        rowNumber: operation.rowNumber,
                        metadata: {
                            accountNumber,
                            type,
                            balance,
                            exportDate,
                        }
                    });
                } else {
                    const existingOperationDto = toBanquePostaleOperationDto(existingOperation);
                    otherImportedOperations.push(existingOperationDto);
                    // Une ligne déjà rapprochée compte comme réimportée, mais elle ne doit
                    // jamais être reproposée comme candidate à une autre opération.
                    if (existingOperation.accountLineId == null) {
                        availableExistingOperations.push(existingOperationDto);
                    }
                }
            }

            const newlyCreatedOperationsDto: BanquePostaleOperationImportDto[] = await transactionService.banquePostaleImportRepository
                .save(newBanquePostaleOperations)
                .then((values) => values.map((op) => toBanquePostaleOperationDto(op)));

            const mergedOperations: BanquePostaleOperationImportDto[] = [
                ...newlyCreatedOperationsDto,
                ...availableExistingOperations
            ];

            const { matchedCandidates, ambiguousCandidates } = await transactionService.matchCandidates(
                accountId,
                mergedOperations
            );

            const proposedIds = new Set([
                ...matchedCandidates.map(({ candidate }) => candidate.id),
                ...ambiguousCandidates.flatMap(({ candidates }) => candidates.map((candidate) => candidate.id)),
            ]);
            const missing = await transactionService.excludeAlreadyChecked(
                accountId,
                mergedOperations.filter((operation) => !proposedIds.has(operation.id)),
                proposedIds
            );

            return {
                linesProcessed: data.operations.length,
                linesCreated: newlyCreatedOperationsDto.length,
                linesSkipped: otherImportedOperations.length,
                matched: matchedCandidates,
                ambiguous: ambiguousCandidates,
                missing,
            };
        });
    }

    /**
     * Affecte les lignes d'import aux opérations de compte avec une cardinalité 1-1.
     *
     * Une affectation certaine consomme son candidat. Les ensembles restants sont
     * recalculés jusqu'à stabilisation: retirer un candidat peut ainsi transformer
     * une ambiguïté en correspondance certaine. Seuls les ensembles encore multiples
     * sont ensuite renvoyés au formulaire pour un choix manuel.
     */
    private async matchCandidates(accountId: number, mergedOperations: BanquePostaleOperationImportDto[]): Promise<{
        matchedCandidates: BanquePostaleMatchedResultPayload[];
        ambiguousCandidates: BanquePostaleAmbiguousResultPayload[];
    }> {
        const uncheckedLines = await this.accountLineService.getAllUncheckedLines(accountId);
        const ambiguousCandidates: BanquePostaleAmbiguousResultPayload[] = [];
        const matchedCandidates: BanquePostaleMatchedResultPayload[] = [];
        const availableCandidateIds = new Set(mergedOperations.map((candidate) => candidate.id));
        const candidatesByLine = uncheckedLines.map((line) => {
            const checkMinDate = new Date(line.dateOperation);
            checkMinDate.setDate(checkMinDate.getDate() - MATCHING_WINDOW_DAYS);

            const checkMaxDate = new Date(line.dateOperation);
            checkMaxDate.setDate(checkMaxDate.getDate() + MATCHING_WINDOW_DAYS);

            const candidates = mergedOperations.filter((candidate) => {
                const parsedCandidateDate = new Date(candidate.dateOperation);

                return candidate.accountId === accountId
                    && parsedCandidateDate >= checkMinDate
                    && parsedCandidateDate <= checkMaxDate
                    && candidate.amount === line.credit - line.debit;
            });

            return { line, candidates };
        });
        const unresolvedLineIds = new Set(uncheckedLines.map((line) => line.id));

        // Propage les affectations certaines jusqu'à ce qu'aucune nouvelle ligne
        // ne puisse réserver à elle seule un candidat encore disponible.
        let assignmentCreated: boolean;
        do {
            assignmentCreated = false;
            for (const { line, candidates } of candidatesByLine) {
                if (!unresolvedLineIds.has(line.id)) {
                    continue;
                }

                const availableCandidates = candidates.filter((candidate) => availableCandidateIds.has(candidate.id));
                if (availableCandidates.length === 1) {
                    availableCandidateIds.delete(availableCandidates[0].id);
                    unresolvedLineIds.delete(line.id);
                    matchedCandidates.push({
                        type: "matched",
                        accountLineId: line.id,
                        candidate: availableCandidates[0]
                    });
                    assignmentCreated = true;
                }
            }
        } while (assignmentCreated);

        for (const { line, candidates } of candidatesByLine) {
            if (!unresolvedLineIds.has(line.id)) {
                continue;
            }

            const availableCandidates = candidates.filter((candidate) => availableCandidateIds.has(candidate.id));
            if (availableCandidates.length > 0) {
                ambiguousCandidates.push({
                    type: "ambiguous",
                    accountLineId: line.id,
                    candidates: availableCandidates
                });
            }
        }

        return { matchedCandidates, ambiguousCandidates };
    }

    /**
     * Écarte les opérations du relevé déjà saisies ET vérifiées à la main dans l'application, mais jamais
     * rattachées à un import : les proposer à la création ferait des doublons.
     *
     * Chaque ligne vérifiée n'écarte qu'une seule opération, y compris d'un import à l'autre : les opérations
     * voisines des relevés précédents participent à l'appariement, sinon une même ligne en écarterait plusieurs.
     */
    private async excludeAlreadyChecked(
        accountId: number,
        operations: BanquePostaleOperationImportDto[],
        proposedIds: ReadonlySet<number>
    ): Promise<BanquePostaleOperationImportDto[]> {
        if (operations.length === 0) return [];

        const dates = operations.map((operation) => operation.dateOperation).sort();
        // Deux opérations ne peuvent se disputer une ligne que si elles sont à moins de deux fenêtres d'écart.
        const from = subDays(parseISO(dates[0]), 2 * MATCHING_WINDOW_DAYS);
        const to = addDays(parseISO(dates[dates.length - 1]), 2 * MATCHING_WINDOW_DAYS);

        const unlinkedLines = await this.getUnlinkedCheckedLines(
            accountId,
            subDays(from, MATCHING_WINDOW_DAYS),
            addDays(to, MATCHING_WINDOW_DAYS)
        );
        const unlinkedImports = await this.banquePostaleImportRepository.findBy({
            accountId,
            accountLineId: IsNull(),
            dateOperation: Between(formatApiDate(from), formatApiDate(to)),
        });

        const distanceTo = (operation: BanquePostaleOperationImportDto, line: AccountLine): number => {
            if (line.credit - line.debit !== operation.amount) return Infinity;
            // Les colonnes `date` sont lues comme des chaînes, malgré leur type `Date`.
            return Math.min(...[line.dateValeur, line.dateOperation]
                .map((lineDate) => normalizeApiDateInput(lineDate))
                .filter((date) => date !== null)
                .map((date) => Math.abs(differenceInCalendarDays(date, parseISO(operation.dateOperation)))));
        };

        // S'il manque des lignes, les opérations les plus proches d'une ligne la gardent, puis les plus anciennes.
        const contenders = unlinkedImports
            .filter((operation) => !proposedIds.has(operation.id))
            .map(toBanquePostaleOperationDto)
            .map((operation) => ({
                operation,
                distance: Math.min(...unlinkedLines.map((line) => distanceTo(operation, line))),
            }))
            .sort((a, b) => (a.distance === b.distance ? 0 : a.distance - b.distance)
                || a.operation.dateOperation.localeCompare(b.operation.dateOperation)
                || a.operation.id - b.operation.id)
            .map(({ operation }) => operation);

        const unmatchedIds = new Set(
            findUnmatched(contenders, unlinkedLines, (operation, line) => distanceTo(operation, line) <= MATCHING_WINDOW_DAYS)
                .map((operation) => operation.id)
        );
        return operations.filter((operation) => unmatchedIds.has(operation.id));
    }

    /** Lignes vérifiées de l'intervalle qui ne sont rattachées à aucune opération de relevé. */
    private async getUnlinkedCheckedLines(accountId: number, from: Date, to: Date): Promise<AccountLine[]> {
        const checkedLines = await this.accountLineService.getCheckedLinesBetween(accountId, from, to);
        if (checkedLines.length === 0) return [];

        const linkedImports = await this.banquePostaleImportRepository.findBy({ accountLineId: In(checkedLines.map((line) => line.id)) });
        const linkedLineIds = new Set(linkedImports.map((linkedImport) => linkedImport.accountLineId));
        return checkedLines.filter((line) => !linkedLineIds.has(line.id));
    }

    /**
     * Rattache l'opération du relevé à la ligne si elle est encore libre, en une seule requête :
     * entre deux utilisateurs simultanés, un seul obtient `true`.
     */
    private async claimImport(importId: number, accountLineId: number): Promise<boolean> {
        const result = await this.banquePostaleImportRepository.update({ id: importId, accountLineId: IsNull() }, { accountLineId });
        return result.affected === 1;
    }

    private async tryLinkValidatedAccountLine(line: AccountLine): Promise<boolean> {
        if (!line.isChecked || !line.dateValeur) {
            return false;
        }

        const alreadyLinked = await this.banquePostaleImportRepository.findOne({
            where: { accountLineId: line.id }
        });
        if (alreadyLinked) {
            return false;
        }

        const normalizedDateValeur = normalizeApiDateInput(line.dateValeur);
        if (!normalizedDateValeur) {
            return false;
        }

        const lineAccountId = line.accountId ?? line.account?.id;
        if (!lineAccountId) {
            return false;
        }

        const candidates = await this.banquePostaleImportRepository.find({
            where: {
                accountId: lineAccountId,
                amount: Number(line.credit) - Number(line.debit),
                dateOperation: formatApiDate(normalizedDateValeur),
                accountLineId: IsNull()
            }
        });

        return candidates.length === 1 && this.claimImport(candidates[0].id, line.id);
    }

    async tryAndValidateAccountLines(userId: number, lines: AccountLine[]): Promise<void> {
        let linkedCount = 0;
        for (const line of lines) {
            if (await this.tryLinkValidatedAccountLine(line)) linkedCount++;
        }
        if (linkedCount > 0) {
            await this.userXpService.addXPForUser(userId, "BANQUE_POSTALE_OPERATION_LINKED", linkedCount);
        }
    }

    /**
     * Persiste les choix explicites effectués dans le formulaire de rapprochement.
     * Chaque identifiant doit appartenir au compte, être encore disponible et ne
     * peut apparaître qu'une fois dans le lot.
     */
    async linkAccountLines(lines: Pick<OperationBatchCheckOutput[number], "id" | "banquePostaleExternalId">[], accountId: number): Promise<void> {
        const externalIds = lines.map((line) => line.banquePostaleExternalId);
        if (new Set(externalIds).size !== externalIds.length) {
            throw badRequest("BANQUE_POSTALE_OPERATION_ALREADY_SELECTED", "A Banque Postale operation cannot be linked to multiple account lines.");
        }

        for (const line of lines) {
            if (!line.banquePostaleExternalId)
                throw internalServerError("BANQUE_POSTALE_EXTERNAL_ID_MISSING", "Banque Postale external ID is missing.");

            const dbLine = await this.banquePostaleImportRepository.findOneBy({
                compositeExternalId: line.banquePostaleExternalId,
                accountLineId: IsNull(),
                accountId
            })

            if (!dbLine || !await this.claimImport(dbLine.id, line.id)) {
                throw notFound("BANQUE_POSTALE_OPERATION_NOT_FOUND", "Opération du relevé introuvable ou déjà rattachée.");
            }
        }
    }

    private findByCompositeExternalId(extId: string): Promise<BanquePostaleOperationImport | null> {
        return this.banquePostaleImportRepository.findOne({
            where: {
                compositeExternalId: extId
            }
        });
    }

    /** Construit l'identité métier commune aux occurrences d'une même transaction. */
    private buildTransactionIdentity(accountId: number, dateOperation: string, label: string, montant: number): string {
        const normalizedLabel = label
            .trim()
            .replace(/\s+/g, "_");

        return `${accountId}|${dateOperation}|${normalizedLabel}|${montant}`.toLocaleUpperCase("fr-FR");
    }

    /** Ajoute le rang stable dans le CSV pour distinguer les transactions identiques. */
    private buildCompositeExternalId(transactionIdentity: string, occurrence: number): string {
        return `${transactionIdentity}|${occurrence}`;
    }
}
