import { ParsedQs } from "qs";
import { randomUUID } from "crypto";
import { EntityManager, In, Repository } from "typeorm";
import { AppDataSource } from "../../../db/dataSource";
import { Account } from "../entities/Account";
import { AccountLine } from "../entities/AccountLine";
import TableQueryMapper from "../../../utils/tableQuery/TableQueryMapper";
import operationTableQueryConfig from "./queryMappers/operationTableQueryConfig";
import TableQueryParser from "../../../utils/tableQuery/TableQueryParser";
import { normalizeApiDateInput } from "../../../utils/ApiDateUtils";
import { formatApiDate } from "../../../utils/DateUtils";
import { OperationBatchCheckInput, OperationBatchCheckOutput, OperationBatchCheckSchema, SaveOperationPayload } from "@chocosous/shared";
import { badRequest, notFound } from "../../../utils/AppError";
import { DeleteResult, Like } from "typeorm";
import UserXpService from "../../core/services/UserXpService";
import BanquePostaleService from "../../externals/service/BanquePostaleService";
import AccountService from "./AccountService";
import { runInTransaction } from "../../../utils/transaction";

const operationAllowedFields = {
    allowedSortFields: new Set(Object.keys(operationTableQueryConfig.sortHandlers)),
    allowedFilterFields: new Set(Object.keys(operationTableQueryConfig.filterHandlers)),
};

const lazyTableQueryParserOptions = {
    ...operationAllowedFields,
    defaultTake: 100,
    maxTake: 200
};

/**
 * Service de gestion des opérations (lignes de compte).
 *
 * Un virement entre deux comptes est matérialisé par DEUX lignes `account_line`
 * strictement miroir, reliées par le même `transferGroupId` :
 * - la ligne "source" (compte émetteur, ex: débit)
 * - la ligne "miroir" (compte cible, ex: crédit, montants inversés, sans poste)
 *
 * Invariants garantis par ce service :
 * - toute création d'un virement crée les deux lignes en une seule transaction ;
 * - toute édition propage les champs "structurels" (montants inversés, date d'opération,
 *   statut de vérification/date de valeur) au miroir, sans jamais écraser les choix
 *   métier propres à chaque compte (label, nature, poste) ;
 * - toute suppression / conversion en opération simple supprime la ligne miroir ;
 * - toute duplication d'un virement crée un NOUVEAU `transferGroupId` (jamais de partage) ;
 * - la validation en lot (checkBatch) propage le statut de vérification au miroir.
 */
export default class AccountLineService {

    private accountLineRepo: Repository<AccountLine>;
    private userXpService: UserXpService;

    constructor(private readonly manager: EntityManager = AppDataSource.manager) {
        this.accountLineRepo = manager.getRepository(AccountLine);
        this.userXpService = new UserXpService(manager);
    }

    /**
     * Charge en une requête les lignes existantes correspondant aux identifiants fournis.
     * @returns Une map id -> ligne persistée (les lignes absentes sont simplement omises).
     */
    private async resolveExistingLinesById(accountLines: Partial<AccountLine>[]): Promise<Map<number, AccountLine>> {
        const ids = accountLines
            .map((line) => line.id)
            .filter((id): id is number => typeof id === "number" && id > 0);

        if (ids.length === 0) {
            return new Map<number, AccountLine>();
        }

        const existingLines = await this.accountLineRepo.findBy({ id: In(ids) });
        return new Map(existingLines.map((line) => [line.id, line]));
    }

    /**
     * Normalise les dates d'une ligne et valide les invariants métier/DB.
     */
    private normalizeAndValidateLine(
        accountLine: Partial<AccountLine>,
        existingLine: AccountLine | undefined,
        context: string
    ): Partial<AccountLine> {
        const hasIsChecked = "isChecked" in accountLine;
        const hasDateValeur = "dateValeur" in accountLine;
        const hasTransferGroupId = "transferGroupId" in accountLine;
        const hasTargetAccount = "targetAccount" in accountLine;

        const normalizedDateOperation = normalizeApiDateInput(accountLine.dateOperation) ?? undefined;
        const normalizedDateValeur = normalizeApiDateInput(accountLine.dateValeur);

        const effectiveIsChecked = hasIsChecked ? Boolean(accountLine.isChecked) : (existingLine?.isChecked ?? false);
        const effectiveDateValeur = hasDateValeur ? normalizedDateValeur : (existingLine?.dateValeur ?? null);

        if (effectiveIsChecked && !effectiveDateValeur) {
            throw badRequest("OPERATION_VALIDATION", `${context}: checked operation must have a dateValeur.`);
        }

        if (!effectiveIsChecked && effectiveDateValeur) {
            throw badRequest("OPERATION_VALIDATION", `${context}: unchecked operation cannot have a dateValeur.`);
        }

        const resolveAccountId = (value: Account | number | null | undefined): number | null => {
            if (value === null || value === undefined) return null;
            if (typeof value === "number") return value > 0 ? value : null;
            return typeof value.id === "number" && value.id > 0 ? value.id : null;
        };

        if (hasTransferGroupId && hasTargetAccount) {
            const hasGroup = Boolean(accountLine.transferGroupId);
            const hasTarget = resolveAccountId(accountLine.targetAccount) !== null;
            if (hasGroup !== hasTarget) {
                throw badRequest("OPERATION_VALIDATION", `${context}: transferGroupId and targetAccount must both be set (linked operation) or both be null (simple operation).`);
            }
        } else if (hasTransferGroupId) {
            const currentTargetId = resolveAccountId(existingLine?.targetAccount);
            const becomesLinked = Boolean(accountLine.transferGroupId);
            if (becomesLinked !== (currentTargetId !== null)) {
                throw badRequest("OPERATION_VALIDATION", `${context}: transferGroupId and targetAccount must both be set (linked operation) or both be null (simple operation).`);
            }
        } else if (hasTargetAccount) {
            const newTargetId = resolveAccountId(accountLine.targetAccount);
            const becomesLinked = newTargetId !== null;
            if (becomesLinked !== Boolean(existingLine?.transferGroupId)) {
                throw badRequest("OPERATION_VALIDATION", `${context}: transferGroupId and targetAccount must both be set (linked operation) or both be null (simple operation).`);
            }
        }

        if (!hasIsChecked && !hasDateValeur) {
            return {
                ...accountLine,
                dateOperation: normalizedDateOperation
            };
        }

        return {
            ...accountLine,
            dateOperation: normalizedDateOperation,
            ...(hasIsChecked && { isChecked: effectiveIsChecked }),
            ...(hasDateValeur && { dateValeur: effectiveDateValeur })
        };
    }

    private async saveAccountLine(accountLine: Partial<AccountLine>): Promise<AccountLine> {
        const existingLine = typeof accountLine.id === "number" && accountLine.id > 0 ?
            await this.accountLineRepo.findOneBy({ id: accountLine.id }) :
            undefined;

        const normalizedLine = this.normalizeAndValidateLine(
            accountLine,
            existingLine ?? undefined,
            `AccountLine ${accountLine.id ?? "new"}`
        );

        return this.accountLineRepo.save(normalizedLine);
    }

    async saveAll(accountLines: Partial<AccountLine>[]): Promise<AccountLine[]> {
        const existingLinesById = await this.resolveExistingLinesById(accountLines);

        const normalizedLines = accountLines.map((line, index) => this.normalizeAndValidateLine(
            line,
            typeof line.id === "number" && line.id > 0 ? existingLinesById.get(line.id) : undefined,
            `AccountLine batch item ${index}`
        ));

        return this.accountLineRepo.save(normalizedLines);
    }

    /**
     * Récupère une ligne de compte spécifique pour un compte donné.
     * @param accountId - Identifiant du compte propriétaire de la ligne.
     * @param accountLineId - Identifiant de la ligne de compte.
     * @throws 404 OPERATION_NOT_FOUND si la ligne n'existe pas dans ce compte.
     */
    async getById(accountId: number, accountLineId: number) {
        const accountLine = await this.accountLineRepo.findOne({
            where: { id: accountLineId, account: { id: accountId } },
            relations: { account: true, targetAccount: true, nature: true, poste: true }
        });

        if (!accountLine) {
            throw notFound("OPERATION_NOT_FOUND", "Operation not found.");
        }

        return accountLine;
    }

    /**
     * Vérifie qu'un virement porte un montant strictement positif dans UN SEUL sens.
     *
     * Le miroir est construit par simple inversion débit ↔ crédit : un virement ne
     * peut donc pas être à la fois débiteur ET créditeur, sinon la paire ne serait
     * pas strictement miroir (montants opposés sur les deux comptes).
     *
     * @throws 400 OPERATION_TRANSFER_VALIDATION si débit ET crédit sont nuls,
     *         ou si les deux sont renseignés en même temps.
     */
    private validateTransferAmounts(line: SaveOperationPayload): void {
        const debit = Number(line.debit ?? 0);
        const credit = Number(line.credit ?? 0);

        if (debit > 0 && credit > 0) {
            throw badRequest("OPERATION_TRANSFER_VALIDATION", "Un virement doit etre dans un seul sens (debit OU credit, pas les deux).");
        }

        if (debit <= 0 && credit <= 0) {
            throw badRequest("OPERATION_TRANSFER_VALIDATION", "Un virement doit avoir un montant strictement positif.");
        }
    }

    /**
     * Résout un compte existant ou lève une erreur 404.
     * @param accountId - Identifiant du compte recherché.
     * @param context - Contexte métier utilisé dans le message d'erreur.
     * @param manager - EntityManager de la transaction courante.
     */
    private async resolveAccountById(accountId: number, context: string, manager: EntityManager): Promise<Account> {
        const account = await new AccountService(manager).getById(accountId);
        if (!account) {
            throw notFound("ACCOUNT_NOT_FOUND", `${context}: compte introuvable (${accountId}).`);
        }
        return account;
    }

    /**
     * Construit la charge utile de la ligne miroir d'un virement.
     *
     * Le miroir inverse les montants (débit ↔ crédit), appartient au compte cible,
     * pointe vers le compte source et ne porte jamais de poste (les postes sont
     * propres à chaque compte).
     *
     * @param line - Ligne source du virement.
     * @param account - Compte source.
     * @param targetAccount - Compte cible.
     * @param transferGroupId - Identifiant de groupe partagé par les deux lignes.
     */
    private buildMirrorLine(line: Partial<AccountLine>, account: Account, targetAccount: Account, transferGroupId: string): Partial<AccountLine> {
        return {
            ...line,
            id: undefined,
            account: targetAccount,
            targetAccount: account,
            transferGroupId,
            poste: null, // Pas de lien entre les postes de comptes différents.
            posteId: null,
            debit: Number(line.credit ?? 0),
            credit: Number(line.debit ?? 0)
        };
    }

    /**
     * Recherche la ligne miroir (sibling) d'une ligne de virement.
     * @param transferGroupId - Groupe de transfert partagé.
     * @param lineId - Identifiant de la ligne courante (exclue du résultat).
     * @param manager - EntityManager de la transaction courante.
     */
    private async findSiblingLine(transferGroupId: string, lineId: number, manager: EntityManager): Promise<AccountLine | null> {
        const repo = manager.getRepository(AccountLine);
        const groupLines = await repo.find({
            where: { transferGroupId },
            relations: { account: true, targetAccount: true }
        });
        return groupLines.find((groupLine) => groupLine.id !== lineId) ?? null;
    }

    /**
     * Recherche paginée/triée/filtrée des opérations d'un compte.
     * @param query - Paramètres de requête HTTP (format table lazy).
     * @param accountId - Identifiant du compte.
     */
    async getLazy(query: ParsedQs, accountId: number): Promise<{ data: AccountLine[]; totalRecords: number }> {
        const parsedQuery = TableQueryParser.parse(query, lazyTableQueryParserOptions);

        const qb = this.accountLineRepo.createQueryBuilder("al")
            .where("al.account_id = :accountId", { accountId })
            .leftJoinAndSelect("al.account", "account")
            .leftJoinAndSelect("al.targetAccount", "targetAccount")
            .leftJoinAndSelect("al.nature", "nature")
            .leftJoinAndSelect("al.poste", "poste");

        TableQueryMapper.applyFilters(
            qb,
            parsedQuery.filters,
            operationTableQueryConfig.filterHandlers
        );
        TableQueryMapper.applySort(
            qb,
            parsedQuery.sort,
            operationTableQueryConfig.sortHandlers,
            operationTableQueryConfig.defaultSort
        );

        const totalRecords = await qb.clone().getCount();
        qb.skip(parsedQuery.pagination.skip).take(parsedQuery.pagination.take);

        const lines = await qb.getMany();
        return {
            data: lines,
            totalRecords
        };
    }

    /**
     * Crée ou met à jour une opération, en gérant le cycle de vie complet du virement :
     *
     * - Création avec `targetAccount` : crée la ligne source + la ligne miroir
     *   (montants inversés) dans la même transaction, liées par un nouveau `transferGroupId`.
     * - Édition d'un virement : propage au miroir les champs structurels (montants inversés,
     *   `dateOperation`, `isChecked`, `dateValeur`) SANS écraser le label, la nature ou le
     *   poste du miroir (choix métier propres à chaque compte). Si le compte cible change,
     *   le miroir est déplacé vers le nouveau compte.
     * - Conversion opération simple → virement : crée le miroir.
     * - Conversion virement → opération simple (`targetAccount: null`) : supprime le miroir.
     *
     * Avec `banquePostaleExternalId`, la ligne est rattachée à cette opération du relevé bancaire
     * (refusé si elle est déjà rattachée : pas de double création).
     *
     * @param line - Charge utile validée (SaveOperationSchema).
     * @param accountId - Compte propriétaire de la ligne éditée.
     * @param userId - Utilisateur à l'origine de l'action (attribution XP).
     * @throws 404 OPERATION_NOT_FOUND / ACCOUNT_NOT_FOUND.
     * @throws 400 OPERATION_TRANSFER_SAME_ACCOUNT si source = cible.
     * @throws 400 OPERATION_TRANSFER_VALIDATION si le montant du virement est nul.
     */
    async save(line: SaveOperationPayload, accountId: number, userId: number): Promise<AccountLine> {
        return runInTransaction(this.manager, async (manager) => {
            const repo = manager.getRepository(AccountLine);
            const accountLineService = new AccountLineService(manager);
            const banquePostaleService = new BanquePostaleService(manager);

            const linkToBankStatement = async (savedLine: AccountLine): Promise<void> => {
                const { banquePostaleExternalId } = line;
                if (banquePostaleExternalId) {
                    await banquePostaleService.linkAccountLines([{ id: savedLine.id, banquePostaleExternalId }], accountId);
                }
                await banquePostaleService.tryAndValidateAccountLines(userId, [savedLine]);
            };

            const existingLine = typeof line.id === "number" && line.id > 0
                ? await repo.findOne({
                    where: { id: line.id, account: { id: accountId } },
                    relations: { account: true, targetAccount: true }
                })
                : null;

            if (line.id && !existingLine) {
                throw notFound("OPERATION_NOT_FOUND", `Operation introuvable: ${line.id}`);
            }

            const account = await this.resolveAccountById(accountId, "Operation.save/account", manager);

            const targetAccountId = line.targetAccount === null
                ? null
                : (line.targetAccount?.id ?? existingLine?.targetAccount?.id ?? null);

            const targetAccount = targetAccountId
                ? await this.resolveAccountById(targetAccountId, "Operation.save/targetAccount", manager)
                : null;

            if (targetAccount && targetAccount.id === account.id) {
                throw badRequest("OPERATION_TRANSFER_SAME_ACCOUNT", "Le compte lié doit etre different du compte source.");
            }

            const primaryLine = {
                ...line,
                account,
                targetAccount,
                transferGroupId: targetAccount ? (existingLine?.transferGroupId ?? randomUUID()) : null
            } as unknown as Partial<AccountLine>;

            if (!targetAccount) {
                // On revient a une operation simple: la ligne courante reste, la ligne miroir disparait.
                const normalizedPrimary = await accountLineService.saveAccountLine({
                    ...primaryLine,
                    targetAccount: null,
                    transferGroupId: null
                }) as AccountLine;

                if (existingLine?.transferGroupId) {
                    const groupedLines = await repo.findBy({ transferGroupId: existingLine.transferGroupId });
                    const siblingIds = groupedLines
                        .filter((groupLine) => groupLine.id !== normalizedPrimary.id)
                        .map((groupLine) => groupLine.id);

                    if (siblingIds.length > 0) {
                        await repo.delete(siblingIds);
                    }
                }

                const savedPrimaryLine = await repo.findOneOrFail({
                    where: { id: normalizedPrimary.id },
                    relations: { account: true, targetAccount: true, nature: true, poste: true }
                });

                await accountLineService.applySaveXp(userId, existingLine, savedPrimaryLine);
                await linkToBankStatement(savedPrimaryLine);

                return savedPrimaryLine;
            }

            this.validateTransferAmounts(line);

            // Un virement est represente par 2 account_line strictement miroir.
            const savedPrimary = await accountLineService.saveAccountLine(primaryLine);

            const sibling = savedPrimary.transferGroupId
                ? await this.findSiblingLine(savedPrimary.transferGroupId, savedPrimary.id, manager)
                : null;

            const mirrorPayload = this.buildMirrorLine(primaryLine, account, targetAccount, savedPrimary.transferGroupId as string);
            const hasTargetChanged = existingLine?.targetAccount?.id !== targetAccount.id;

            // Lors d'une edition standard d'un virement existant, on n'ecrase pas le miroir en
            // entier pour ne pas propager les choix metier (label/nature/poste) d'un compte a
            // l'autre. En revanche, les champs "structurels" du virement (montants, dates,
            // statut de verification) doivent TOUJOURS rester synchronises entre les deux lignes.
            if (sibling) {
                if (hasTargetChanged) {
                    // Le compte cible change : on repositionne completement le miroir.
                    await accountLineService.saveAccountLine({ ...mirrorPayload, id: sibling.id });
                } else {
                    await accountLineService.saveAccountLine({
                        id: sibling.id,
                        dateOperation: mirrorPayload.dateOperation,
                        debit: mirrorPayload.debit,
                        credit: mirrorPayload.credit,
                        isChecked: mirrorPayload.isChecked,
                        dateValeur: mirrorPayload.dateValeur
                    });
                }
            } else {
                // Nouveau virement (ou miroir manquant) : on cree la ligne miroir.
                await accountLineService.saveAccountLine(mirrorPayload);
            }

            const savedPrimaryLine = await repo.findOneOrFail({
                where: { id: savedPrimary.id },
                relations: { account: true, targetAccount: true, nature: true, poste: true }
            });

            await accountLineService.applySaveXp(userId, existingLine, savedPrimaryLine);
            await linkToBankStatement(savedPrimaryLine);

            return savedPrimaryLine;
        });
    }

    /**
     * Attribue les XP liés à la sauvegarde d'une opération :
     * - création → XP de création ;
     * - première validation (dateValeur nouvellement renseignée) → XP de validation.
     */
    private async applySaveXp(userId: number, existingLine: AccountLine | null, savedPrimaryLine: AccountLine): Promise<void> {
        const isCreation = !existingLine;
        if (isCreation) {
            await this.userXpService.addXPForUser(userId, "ACCOUNT_LINE_OPERATION_CREATED");
        } else if (!existingLine.dateValeur && savedPrimaryLine.dateValeur) {
            await this.userXpService.addXPForUser(userId, "ACCOUNT_LINE_OPERATION_VALIDATED");
        }
    }

    /**
     * Valide une liste d'opérations en batch.
     * OperationBatchCheckSchema: liste d'objets avec id, isChecked et dateValeur.
     *
     * Pour chaque ligne appartenant à un virement, le statut de vérification
     * (isChecked + dateValeur) est propagé à la ligne miroir afin que les deux
     * comptes restent cohérents.
     *
     * @param payload - Liste des validations à appliquer.
     * @param accountId - Compte propriétaire des lignes validées.
     * @param creatorId - Utilisateur à l'origine de la validation (attribution XP).
     * @returns Le nombre d'opérations demandées (hors miroirs propagés).
     * @throws 400 OPERATION_VALIDATION si une dateValeur est invalide.
     * @throws 404 OPERATION_NOT_FOUND si une ligne n'appartient pas au compte.
     */
    async checkBatch(payload: OperationBatchCheckInput, accountId: number, creatorId: number): Promise<{ updatedCount: number }> {
        const normalized: OperationBatchCheckOutput = OperationBatchCheckSchema.parse(payload);

        const updatedLines = await runInTransaction(this.manager, async (manager) => {
            const transactionService = new AccountLineService(manager);
            const bpService = new BanquePostaleService(manager);

            const ids = normalized.map((check) => check.id);
            const existingLines = await transactionService.accountLineRepo
                .createQueryBuilder("al")
                .where("al.id IN (:...ids)", { ids })
                .andWhere("al.account_id = :accountId", { accountId })
                .getMany();

            if (existingLines.length !== ids.length)
                throw notFound("OPERATION_NOT_FOUND", "One or more operations were not found.");

            const explicitlyMatched = normalized.filter((check) => check.banquePostaleExternalId);
            const toTryAndMatch = normalized.filter((check) => !check.banquePostaleExternalId);

            // Valide les choix issus du formulaire avant de modifier les lignes de compte.
            await bpService.linkAccountLines(explicitlyMatched, accountId);

            const savedLines = await transactionService.saveAll(normalized);

            // Propage le statut de verification aux lignes miroir des virements.
            const mirrorChecks = normalized
                .map((check) => ({
                    check,
                    transferGroupId: existingLines.find((line) => line.id === check.id)?.transferGroupId
                }))
                .filter((entry): entry is typeof entry & { transferGroupId: string } => Boolean(entry.transferGroupId));

            if (mirrorChecks.length > 0) {
                const mirrorLines = await transactionService.accountLineRepo.find({
                    where: { transferGroupId: In(mirrorChecks.map((entry) => entry.transferGroupId)) }
                });
                const checkedIds = new Set(ids);
                const checkByTransferGroupId = new Map(mirrorChecks.map((entry) => [entry.transferGroupId, entry.check]));

                const mirrorUpdates = mirrorLines
                    .filter((mirror) => !checkedIds.has(mirror.id))
                    .map((mirror) => {
                        const check = checkByTransferGroupId.get(mirror.transferGroupId as string);
                        return {
                            id: mirror.id,
                            isChecked: check?.isChecked,
                            dateValeur: check?.dateValeur
                        };
                    });

                if (mirrorUpdates.length > 0) {
                    await transactionService.saveAll(mirrorUpdates);
                }
            }

            const checkedLineIdsToLink = toTryAndMatch.map((check) => check.id);
            const checkedLinesToLink = checkedLineIdsToLink.length > 0
                ? await transactionService.accountLineRepo.findBy({ id: In(checkedLineIdsToLink) })
                : [];

            // Lignes sans choix explicite à matcher strictement.
            await bpService.tryAndValidateAccountLines(creatorId, checkedLinesToLink);

            // Ajout xp utilisateur.
            await transactionService.userXpService.addXPForUser(creatorId, "ACCOUNT_LINE_OPERATION_VALIDATED", savedLines.length);
            return savedLines;

        });

        return { updatedCount: updatedLines.length };
    }

    /**
     * Retourne toutes les opérations non vérifiées d'un compte (écran de rapprochement).
     * @param accountId - Identifiant du compte.
     */
    async getAllUncheckedLines(accountId: number): Promise<AccountLine[]> {
        return this.accountLineRepo
            .createQueryBuilder("al")
            .leftJoinAndSelect("al.account", "account")
            .leftJoinAndSelect("al.targetAccount", "targetAccount")
            .leftJoinAndSelect("al.nature", "nature")
            .leftJoinAndSelect("al.poste", "poste")
            .where("al.account_id = :accountId", { accountId })
            .andWhere("al.isChecked = :isChecked", { isChecked: false })
            .orderBy("al.dateOperation", "DESC")
            .addOrderBy("al.id", "DESC")
            .getMany();
    }

    /**
     * Retourne les opérations vérifiées d'un compte dont la date d'opération ou de valeur est dans l'intervalle (inclus).
     */
    async getCheckedLinesBetween(accountId: number, from: Date, to: Date): Promise<AccountLine[]> {
        return this.accountLineRepo
            .createQueryBuilder("al")
            .where("al.account_id = :accountId", { accountId })
            .andWhere("al.isChecked = :isChecked", { isChecked: true })
            .andWhere("((al.dateOperation >= :from AND al.dateOperation <= :to) OR (al.dateValeur >= :from AND al.dateValeur <= :to))", {
                from: formatApiDate(from),
                to: formatApiDate(to),
            })
            .getMany();
    }

    /**
     * Retourne les opérations d'un compte pour l'export (CSV...), filtrées et triées
     * selon les mêmes paramètres que la requête lazy (sans pagination).
     */
    async getAllForExport(query: ParsedQs, accountId: number): Promise<AccountLine[]> {
        const parsedQuery = TableQueryParser.parse(query, { ...operationAllowedFields, pagination: false as const });

        const qb = this.accountLineRepo
            .createQueryBuilder("al")
            .leftJoinAndSelect("al.account", "account")
            .leftJoinAndSelect("al.targetAccount", "targetAccount")
            .leftJoinAndSelect("al.nature", "nature")
            .leftJoinAndSelect("al.poste", "poste")
            .where("al.account_id = :accountId", { accountId });

        TableQueryMapper.applyFilters(qb, parsedQuery.filters, operationTableQueryConfig.filterHandlers);
        TableQueryMapper.applySort(qb, parsedQuery.sort, operationTableQueryConfig.sortHandlers, operationTableQueryConfig.defaultSort);

        return qb.getMany();
    }

    async getCategorizationHistory(): Promise<AccountLine[]> {
        return this.accountLineRepo.find({
            relations: ["poste", "nature", "account"],
            select: ["id", "label", "accountId"],
        });
    }

    async getLabelsByAccount(accountId: number): Promise<Array<Pick<AccountLine, "label">>> {
        return this.accountLineRepo.find({
            where: { accountId },
            select: ["label"],
        });
    }

    async getBalanceDeltaSinceDate(
        checkedOnly: boolean,
        fromDate: Date,
        toDate: Date | undefined,
        accountId: number
    ): Promise<{ value: string | number } | undefined> {
        let query = this.accountLineRepo
            .createQueryBuilder("line")
            .select("COALESCE(SUM(line.credit - line.debit), 0)", "value")
            .where("line.account_id = :accountId", { accountId })
            .andWhere("line.dateOperation >= :fromDate", { fromDate })
            .leftJoin("line.nature", "nature")
            .andWhere("(nature.id IS NULL OR nature.isHorsCompte = false)");

        if (toDate) {
            query = query.andWhere("line.dateOperation <= :toDate", { toDate });
        }
        if (checkedOnly) {
            query = query.andWhere("line.isChecked = :isChecked", { isChecked: true });
        }

        return query.getRawOne<{ value: string | number }>();
    }

    async getOperationsToCheckCounts(accountId: number): Promise<{ inAccount: number; horsCompte: number }> {
        const rawCounts = await this.accountLineRepo
            .createQueryBuilder("line")
            .leftJoin("line.nature", "nature")
            .where("line.account_id = :accountId", { accountId })
            .select(
                "SUM(CASE WHEN line.isChecked = false AND (nature.id IS NULL OR nature.isHorsCompte = false) THEN 1 ELSE 0 END)",
                "inAccount"
            )
            .addSelect(
                "SUM(CASE WHEN line.isChecked = false AND nature.isHorsCompte = true THEN 1 ELSE 0 END)",
                "horsCompte"
            )
            .getRawOne<{ inAccount: string | number | null; horsCompte: string | number | null }>();

        return {
            inAccount: Number(rawCounts?.inAccount ?? 0),
            horsCompte: Number(rawCounts?.horsCompte ?? 0),
        };
    }

    async getActualByPoste(accountId: number, month: number, year: number): Promise<Array<{
        posteId: number;
        posteLabel: string;
        posteColor: string;
        actualAmount: string;
    }>> {
        return this.accountLineRepo
            .createQueryBuilder("line")
            .innerJoin("line.poste", "poste")
            .select("poste.id", "posteId")
            .addSelect("poste.label", "posteLabel")
            .addSelect("poste.color", "posteColor")
            .addSelect("COALESCE(SUM(line.debit), 0)", "actualAmount")
            .where("line.account_id = :accountId", { accountId })
            .andWhere("line.dateOperation >= :monthStart", { monthStart: new Date(year, month - 1, 1) })
            .andWhere("line.dateOperation < :nextMonthStart", { nextMonthStart: new Date(year, month, 1) })
            .groupBy("poste.id")
            .addGroupBy("poste.label")
            .addGroupBy("poste.color")
            .getRawMany();
    }

    /**
     * Débits et crédits par mois et par poste, sur [from, toExclusive[.
     * Les opérations sans poste sont ignorées.
     */
    async getMonthlyFlowsByPoste(accountId: number, from: Date, toExclusive: Date): Promise<Array<{
        posteId: number;
        posteLabel: string;
        posteColor: string;
        year: number;
        month: number;
        debit: number;
        credit: number;
    }>> {
        const rows = await this.accountLineRepo
            .createQueryBuilder("line")
            .innerJoin("line.poste", "poste")
            .select("poste.id", "posteId")
            .addSelect("poste.label", "posteLabel")
            .addSelect("poste.color", "posteColor")
            .addSelect("EXTRACT(YEAR FROM line.dateOperation)", "year")
            .addSelect("EXTRACT(MONTH FROM line.dateOperation)", "month")
            .addSelect("COALESCE(SUM(line.debit), 0)", "debit")
            .addSelect("COALESCE(SUM(line.credit), 0)", "credit")
            .where("line.account_id = :accountId", { accountId })
            .andWhere("line.dateOperation >= :from", { from })
            .andWhere("line.dateOperation < :toExclusive", { toExclusive })
            .groupBy("poste.id")
            .addGroupBy("poste.label")
            .addGroupBy("poste.color")
            .addGroupBy("year")
            .addGroupBy("month")
            .getRawMany<{ posteId: number; posteLabel: string; posteColor: string; year: string; month: string; debit: string; credit: string }>();

        return rows.map((row) => ({
            ...row,
            year: Number(row.year),
            month: Number(row.month),
            debit: Number(row.debit),
            credit: Number(row.credit),
        }));
    }

    /** Date de la plus ancienne opération du compte, ou null s'il n'en a aucune. */
    async getFirstOperationDate(accountId: number): Promise<Date | null> {
        const row = await this.accountLineRepo
            .createQueryBuilder("line")
            .select("MIN(line.dateOperation)", "firstDate")
            .where("line.account_id = :accountId", { accountId })
            .getRawOne<{ firstDate: string | Date | null }>();

        return row?.firstDate ? new Date(row.firstDate) : null;
    }

    async getMonthlyByPosteRaw(
        fromMonth: Date,
        toMonth: Date,
        posteIds: number[],
        accountId: number
    ): Promise<Array<{ year: string; month: string; posteId: number; posteLabel: string; posteColor: string; total: string }>> {
        return this.accountLineRepo
            .createQueryBuilder("line")
            .select("EXTRACT(YEAR FROM line.dateOperation)", "year")
            .addSelect("EXTRACT(MONTH FROM line.dateOperation)", "month")
            .addSelect("poste.id", "posteId")
            .addSelect("poste.label", "posteLabel")
            .addSelect("poste.color", "posteColor")
            .addSelect("COALESCE(SUM(line.credit - line.debit), 0)", "total")
            .innerJoin("line.poste", "poste")
            .where("line.account_id = :accountId", { accountId })
            .andWhere("line.dateOperation >= :fromStart", {
                fromStart: new Date(fromMonth.getFullYear(), fromMonth.getMonth(), 1),
            })
            .andWhere("line.dateOperation < :toNextMonth", {
                toNextMonth: new Date(toMonth.getFullYear(), toMonth.getMonth() + 1, 1),
            })
            .andWhere("poste.account_id = :accountId", { accountId })
            .andWhere("poste.id IN (:...posteIds)", { posteIds })
            .groupBy("year")
            .addGroupBy("month")
            .addGroupBy("poste.id")
            .addGroupBy("poste.label")
            .addGroupBy("poste.color")
            .orderBy("year", "ASC")
            .addOrderBy("month", "ASC")
            .addOrderBy("poste.label", "ASC")
            .getRawMany();
    }

    async getLinkedCountsByNature(): Promise<Map<number, number>> {
        const rows = await this.accountLineRepo
            .createQueryBuilder("line")
            .select("line.nature_id", "id")
            .addSelect("COUNT(line.id)", "linkedCount")
            .where("line.nature_id IS NOT NULL")
            .groupBy("line.nature_id")
            .getRawMany<{ id: string; linkedCount: string }>();

        return new Map(rows.map((row) => [Number(row.id), Number(row.linkedCount)]));
    }

    async getLinkedCountsByPoste(accountId: number): Promise<Map<number, number>> {
        const rows = await this.accountLineRepo
            .createQueryBuilder("line")
            .select("line.poste_id", "id")
            .addSelect("COUNT(line.id)", "linkedCount")
            .where("line.account_id = :accountId", { accountId })
            .andWhere("line.poste_id IS NOT NULL")
            .groupBy("line.poste_id")
            .getRawMany<{ id: string; linkedCount: string }>();

        return new Map(rows.map((row) => [Number(row.id), Number(row.linkedCount)]));
    }

    async clearNature(natureId: number): Promise<void> {
        await this.accountLineRepo
            .createQueryBuilder()
            .update(AccountLine)
            .set({ natureId: null })
            .where("nature_id = :natureId", { natureId })
            .execute();
    }

    async clearPoste(posteId: number): Promise<void> {
        await this.accountLineRepo
            .createQueryBuilder()
            .update(AccountLine)
            .set({ posteId: null })
            .where("poste_id = :posteId", { posteId })
            .execute();
    }

    /**
     * Supprime une opération. Si la ligne appartient à un virement, la ligne miroir
     * du compte lié est supprimée dans la même transaction (pas de miroir orphelin).
     *
     * @param accountingLineId - Identifiant de la ligne à supprimer.
     * @param accountId - Compte propriétaire attendu de la ligne.
     * @throws 404 ACCOUNT_NOT_FOUND si le compte n'existe pas.
     * @throws 404 OPERATION_NOT_FOUND si la ligne n'existe pas dans ce compte.
     */
    async delete(accountingLineId: number, accountId: number): Promise<DeleteResult> {
        return runInTransaction(this.manager, async (manager) => {
            const repo = manager.getRepository(AccountLine);
            const account = await this.resolveAccountById(accountId, "Operation.delete/account", manager);

            const line = await repo.findOne({
                where: { id: accountingLineId, account: { id: account.id } }
            });

            if (!line) {
                throw notFound("OPERATION_NOT_FOUND", "Operation not found.");
            }

            const idsToDelete = [line.id];
            if (line.transferGroupId) {
                const sibling = await this.findSiblingLine(line.transferGroupId, line.id, manager);
                if (sibling) {
                    idsToDelete.push(sibling.id);
                }
            }

            return repo.delete(idsToDelete);
        });
    }

    /**
     * Duplique une opération en lui attribuant un label suffixé "(n)".
     *
     * - La copie repart non vérifiée (isChecked = false, dateValeur = null) :
     *   la duplication est une nouvelle opération qui n'a pas encore été rapprochée.
     * - Si la ligne d'origine est un virement, le virement est dupliqué en entier :
     *   une NOUVELLE paire miroir est créée avec un nouveau `transferGroupId`
     *   (jamais de partage de groupe entre virements distincts).
     *
     * - L'utilisateur gagne l'XP de duplication (moins qu'une création).
     *
     * @param accountId - Compte propriétaire de la ligne à dupliquer.
     * @param lineId - Identifiant de la ligne à dupliquer.
     * @param userId - Utilisateur à l'origine de la duplication (attribution XP).
     * @returns La nouvelle ligne (source) créée.
     * @throws 404 ACCOUNT_NOT_FOUND si le compte n'existe pas.
     * @throws 404 OPERATION_NOT_FOUND si la ligne n'existe pas dans ce compte.
     */
    async duplicateLine(accountId: number, lineId: number, userId: number): Promise<AccountLine> {
        return runInTransaction(this.manager, async (manager) => {
            const account = await this.resolveAccountById(accountId, "Operation.duplicate/account", manager);
            const accountLineService = new AccountLineService(manager);

            const existingLine = await manager.getRepository(AccountLine).findOne({
                where: { id: lineId, account: { id: account.id } },
                relations: { account: true, targetAccount: true, nature: true, poste: true }
            });

            if (!existingLine) {
                throw notFound("OPERATION_NOT_FOUND", "Operation not found.");
            }

            // Regex pour détecter un éventuel (numéro) à la fin du label
            const labelRegex = /^(.*?)(?:\s\((\d+)\))?$/;
            const match = existingLine.label.match(labelRegex);
            const baseLabel = match ? match[1] : existingLine.label;

            // Récupérer toutes les lignes qui commencent par ce baseLabel
            const similarLines = await manager.getRepository(AccountLine).find({
                where: {
                    label: Like(`${baseLabel}%`),
                    account: { id: account.id }
                }
            });

            // Trouver le plus grand numéro existant
            let maxIndex = 0;
            const numberRegex = /\((\d+)\)$/;
            for (const line of similarLines) {
                const numMatch = line.label.match(numberRegex);
                if (numMatch) {
                    const num = parseInt(numMatch[1], 10);
                    if (num > maxIndex) maxIndex = num;
                }
            }

            const newIndex = maxIndex + 1;
            const newLabel = `${baseLabel} (${newIndex})`;

            // La duplication cree une nouvelle operation : elle repart non verifiee
            // et ne partage jamais le transferGroupId de la ligne d'origine.
            const newLine: Partial<AccountLine> = {
                label: newLabel,
                dateOperation: existingLine.dateOperation,
                isChecked: false,
                dateValeur: null,
                debit: existingLine.debit,
                credit: existingLine.credit,
                natureId: existingLine.natureId ?? existingLine.nature?.id ?? null,
                posteId: existingLine.posteId ?? existingLine.poste?.id ?? null,
                source: existingLine.source,
                account,
                targetAccount: existingLine.targetAccount ?? null,
                transferGroupId: existingLine.targetAccount ? randomUUID() : null
            };

            const savedLine = await accountLineService.saveAccountLine(newLine);

            // Duplique la ligne miroir pour que le virement reste complet sur les deux comptes.
            if (existingLine.targetAccount && savedLine.transferGroupId) {
                const mirrorPayload = this.buildMirrorLine(newLine, account, existingLine.targetAccount, savedLine.transferGroupId);
                await accountLineService.saveAccountLine(mirrorPayload);
            }

            await accountLineService.userXpService.addXPForUser(userId, "ACCOUNT_LINE_OPERATION_DUPLICATED");

            return savedLine;
        });
    }
}
