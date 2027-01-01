import { AppDataSource } from "../../../db/dataSource";
import { Account } from "../entities/Account";
import { AccountUser, AccountUserRole } from "../entities/AccountUser";
import type { AccountDetailDto, AccountDto, AccountDeletionSummary, SaveAccountPayload } from "@chocosous/shared";
import type { EntityManager, Repository } from "typeorm";
import { badRequest, forbidden, notFound } from "../../../utils/AppError";
import { runInTransaction } from "../../../utils/transaction";
import { normalizeApiDateInput } from "../../../utils/ApiDateUtils";
import { formatApiDate } from "../../../utils/DateUtils";

export default class AccountService {
    private readonly accountRepo: Repository<Account>;
    private readonly accountUserRepo: Repository<AccountUser>;

    constructor(private readonly manager: EntityManager = AppDataSource.manager) {
        this.accountRepo = manager.getRepository(Account);
        this.accountUserRepo = manager.getRepository(AccountUser);
    }

    async getById(accountId: number): Promise<Account | null> {
        return this.accountRepo.findOne({ where: { id: accountId } });
    }

    async getAllForUser(userId: number): Promise<AccountDto[]> {
        const memberships = await this.accountUserRepo.find({
            where: { userId },
            relations: { account: true },
            order: { account: { id: "ASC" } },
        });

        return memberships.map(({ account }) => ({
            id: account.id,
            label: account.label,
        }));
    }

    async getAll(): Promise<AccountDto[]> {
        const accounts = await this.accountRepo.find({
            select: { id: true, label: true },
            order: { id: "ASC" },
        });
        return accounts.map((account) => ({
            id: account.id,
            label: account.label,
        }));
    }

    async getDetail(accountId: number): Promise<AccountDetailDto> {
        const account = await this.accountRepo.findOne({
            where: { id: accountId },
            relations: { createdBy: true, accountUsers: { user: true } },
        });

        if (!account) {
            throw notFound("ACCOUNT_NOT_FOUND", `Compte introuvable (${accountId}).`);
        }

        return {
            id: account.id,
            label: account.label,
            bank: account.bank,
            baseLineAmount: Number(account.baseLineAmount),
            baseLineEffectiveDate: account.baseLineEffectiveDate instanceof Date
                ? formatApiDate(account.baseLineEffectiveDate)
                : String(account.baseLineEffectiveDate),
            members: account.accountUsers.map((au) => ({
                userId: au.user.id,
                username: au.user.username,
                avatar: au.user.avatar,
                role: au.role,
            })),
            createdBy: {
                userId: account.createdBy.id,
                username: account.createdBy.username,
            },
        };
    }

    async create(payload: SaveAccountPayload, creatorUserId: number): Promise<AccountDetailDto> {
        return runInTransaction(this.manager, async (txManager) => {
            const txAccountRepo = txManager.getRepository(Account);
            const txAccountUserRepo = txManager.getRepository(AccountUser);

            const account = txAccountRepo.create({
                label: payload.label,
                bank: payload.bank ?? null,
                baseLineAmount: payload.baseLineAmount ?? 0,
                baseLineEffectiveDate: payload.baseLineEffectiveDate
                    ? normalizeApiDateInput(payload.baseLineEffectiveDate) ?? new Date()
                    : new Date(),
                createdById: creatorUserId,
            });

            const savedAccount = await txAccountRepo.save(account);

            const memberUserIds = new Set(payload.memberUserIds);
            memberUserIds.add(creatorUserId);

            const accountUsers: AccountUser[] = [];
            for (const userId of memberUserIds) {
                accountUsers.push(txAccountUserRepo.create({
                    accountId: savedAccount.id,
                    userId,
                    role: userId === creatorUserId ? AccountUserRole.OWNER : AccountUserRole.MEMBER,
                }));
            }
            await txAccountUserRepo.save(accountUsers);

            return new AccountService(txManager).getDetail(savedAccount.id);
        });
    }

    async update(accountId: number, payload: SaveAccountPayload, userId: number): Promise<AccountDetailDto> {
        return runInTransaction(this.manager, async (txManager) => {
            const txAccountRepo = txManager.getRepository(Account);
            const txAccountUserRepo = txManager.getRepository(AccountUser);
            const txService = new AccountService(txManager);

            const account = await txAccountRepo.findOneBy({ id: accountId });
            if (!account) {
                throw notFound("ACCOUNT_NOT_FOUND", `Compte introuvable (${accountId}).`);
            }

            account.label = payload.label;
            if (payload.bank !== undefined) account.bank = payload.bank;
            if (payload.baseLineAmount !== undefined) account.baseLineAmount = payload.baseLineAmount;
            if (payload.baseLineEffectiveDate !== undefined) {
                account.baseLineEffectiveDate = normalizeApiDateInput(payload.baseLineEffectiveDate) ?? account.baseLineEffectiveDate;
            }

            await txAccountRepo.save(account);

            // Gestion des membres
            const memberUserIds = new Set(payload.memberUserIds);
            if (memberUserIds.size === 0) {
                throw badRequest("ACCOUNT_NO_MEMBERS", "Un compte doit avoir au moins un membre.");
            }

            const currentMembers = await txAccountUserRepo.findBy({ accountId });
            const currentMemberIds = new Set(currentMembers.map((m) => m.userId));

            // Retirer les membres qui ne sont plus dans la liste
            const toRemove = currentMembers.filter((m) => !memberUserIds.has(m.userId));
            if (toRemove.length > 0) {
                await txAccountUserRepo.remove(toRemove);
            }

            // Ajouter les nouveaux membres
            const toAdd = [...memberUserIds].filter((id) => !currentMemberIds.has(id));
            if (toAdd.length > 0) {
                const newMembers = toAdd.map((uid) => txAccountUserRepo.create({
                    accountId,
                    userId: uid,
                    role: AccountUserRole.MEMBER,
                }));
                await txAccountUserRepo.save(newMembers);
            }

            return txService.getDetail(accountId);
        });
    }

    async getDeletionSummary(accountId: number): Promise<AccountDeletionSummary> {
        const account = await this.accountRepo.findOneBy({ id: accountId });
        if (!account) {
            throw notFound("ACCOUNT_NOT_FOUND", `Compte introuvable (${accountId}).`);
        }

        const [operationsCount, uncheckedOperationsCount, recurringExpensesCount, budgetItemsCount, rulesCount] =
            await Promise.all([
                this.manager.query(
                    `SELECT COUNT(*) as count FROM account_line WHERE account_id = $1`, [accountId]
                ).then((r: { count: string }[]) => parseInt(r[0].count)),
                this.manager.query(
                    `SELECT COUNT(*) as count FROM account_line WHERE account_id = $1 AND "isChecked" = false`, [accountId]
                ).then((r: { count: string }[]) => parseInt(r[0].count)),
                this.manager.query(
                    `SELECT COUNT(*) as count FROM recurring_expense WHERE account_id = $1`, [accountId]
                ).then((r: { count: string }[]) => parseInt(r[0].count)),
                this.manager.query(
                    `SELECT COUNT(*) as count FROM budget_item WHERE account_id = $1`, [accountId]
                ).then((r: { count: string }[]) => parseInt(r[0].count)),
                this.manager.query(
                    `SELECT COUNT(*) as count FROM account_line_rule WHERE account_id = $1`, [accountId]
                ).then((r: { count: string }[]) => parseInt(r[0].count)),
            ]);

        const balanceRow = await this.manager.query(
            `SELECT COALESCE(SUM("credit" - "debit"), 0) as delta FROM account_line WHERE account_id = $1`, [accountId]
        );
        const currentBalance = Number(account.baseLineAmount) + parseFloat(balanceRow[0].delta);

        return {
            accountId,
            label: account.label,
            operationsCount,
            uncheckedOperationsCount,
            recurringExpensesCount,
            budgetItemsCount,
            rulesCount,
            currentBalance,
        };
    }

    async delete(accountId: number): Promise<void> {
        return runInTransaction(this.manager, async (txManager) => {
            const summary = await new AccountService(txManager).getDeletionSummary(accountId);

            if (summary.uncheckedOperationsCount > 0) {
                throw badRequest(
                    "ACCOUNT_HAS_UNCHECKED_OPERATIONS",
                    `Impossible de supprimer : ${summary.uncheckedOperationsCount} opération(s) non vérifiée(s). Vérifiez ou supprimez-les d'abord.`
                );
            }

            // Convertir les opérations miroir pointant vers ce compte en opérations simples
            await txManager.query(
                `UPDATE account_line SET "transfer_group_id" = NULL, "target_account_id" = NULL WHERE "target_account_id" = $1`,
                [accountId]
            );

            // Nullifier les liens d'import banque postale
            await txManager.query(
                `UPDATE banque_postale_operation_import SET "accountLineId" = NULL WHERE "accountLineId" IN (SELECT id FROM account_line WHERE account_id = $1)`,
                [accountId]
            );
            await txManager.query(
                `DELETE FROM banque_postale_operation_import WHERE "accountId" = $1`,
                [accountId]
            );

            // Les account_line_rule sont supprimées par CASCADE
            // Supprimer budget_items, recurring_expenses, account_lines, postes, account_users
            await txManager.query(`DELETE FROM budget_item WHERE account_id = $1`, [accountId]);
            await txManager.query(`DELETE FROM recurring_expense WHERE account_id = $1`, [accountId]);
            await txManager.query(`DELETE FROM account_line WHERE account_id = $1`, [accountId]);
            await txManager.query(`DELETE FROM account_line_poste WHERE account_id = $1`, [accountId]);
            await txManager.query(`DELETE FROM account_user WHERE account_id = $1`, [accountId]);
            await txManager.query(`DELETE FROM account WHERE id = $1`, [accountId]);
        });
    }

    async exists(accountId: number): Promise<boolean> {
        return this.accountRepo.exists({ where: { id: accountId } });
    }

    async hasAccess(accountId: number, userId: number): Promise<boolean> {
        return this.accountUserRepo.exists({ where: { accountId, userId } });
    }

    async requireMembership(accountId: number, userId: number): Promise<void> {
        const has = await this.hasAccess(accountId, userId);
        if (!has) throw forbidden("ACCOUNT_ACCESS_DENIED", "Accès refusé à ce compte");
    }

    async requireOwnership(accountId: number, userId: number): Promise<void> {
        const membership = await this.accountUserRepo.findOne({
            where: { accountId, userId },
        });
        if (!membership || membership.role !== AccountUserRole.OWNER) {
            throw forbidden("ACCOUNT_OWNER_REQUIRED", "Seul un propriétaire peut effectuer cette action");
        }
    }
}
