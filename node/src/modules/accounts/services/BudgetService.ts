import { AppDataSource } from "../../../db/dataSource";
import { badRequest, notFound } from "../../../utils/AppError";
import type { AccountLinePoste } from "../entities/AccountLinePoste";
import { BudgetItem } from "../entities/BudgetItem";
import type { BudgetHistoryDto, BudgetItemDto, BudgetPosteHistoryDto, RecurringExpenseFrequency, SaveBudgetItemPayload, UnifiedBudgetLine } from "@chocosous/shared";
import { toBudgetItemDto } from "../mappers/BudgetItemMapper";
import type { EntityManager, Repository } from "typeorm";
import { formatApiDate } from "../../../utils/DateUtils";
import AccountLineService from "./AccountLineService";
import { detectBudgetInsight, netSpend } from "./budgetInsightRules";
import PosteService from "./PosteService";
import RecurringExpenseService from "./RecurringExpenseService";

/** Nombre de mois complets comparés au budget. */
const HISTORY_MONTHS = 12;

export interface PosteBudget {
    label: string;
    color: string;
    amount: number;
}

type BudgetLineAmounts = Pick<UnifiedBudgetLine, "amount" | "debit" | "credit">;

export default class BudgetService {
    private readonly budgetItemRepo: Repository<BudgetItem>;
    private readonly posteService: PosteService;
    private readonly recurringExpenseService: RecurringExpenseService;
    private readonly accountLineService: AccountLineService;

    constructor(manager: EntityManager = AppDataSource.manager) {
        this.budgetItemRepo = manager.getRepository(BudgetItem);
        this.accountLineService = new AccountLineService(manager);
        this.posteService = new PosteService(manager);
        this.recurringExpenseService = new RecurringExpenseService(manager);
    }

    async getBudgetItems(accountId: number): Promise<BudgetItemDto[]> {
        const lines = await this.budgetItemRepo.find({
            where: { account: { id: accountId } },
            relations: { poste: true },
            order: { sortOrder: "ASC", id: "ASC" }
        });

        return lines.map(toBudgetItemDto);
    }

    /**
     * Get unified budget view combining active BudgetItems and active RecurringExpenses.
     * Sorted by poste then source.
     */
    async getUnifiedBudgetByPoste(accountId: number): Promise<UnifiedBudgetLine[]> {
        const [budgetItems, recurringExpenses] = await Promise.all([
            this.budgetItemRepo.find({
                where: { isActive: true, account: { id: accountId } },
                relations: { poste: true },
            }),
            this.recurringExpenseService.getAllRecurringExpenses(accountId, true),
        ]);

        const lines: UnifiedBudgetLine[] = [];

        for (const item of budgetItems) {
            const amounts = BudgetService.toBudgetLineAmounts(Number(item.amount));

            lines.push({
                id: `budget_${item.id}`,
                source: 'budget',
                label: item.label,
                ...amounts,
                posteId: item.poste?.id ?? null,
                posteLabel: item.poste?.label ?? null,
                posteColor: item.poste?.color ?? null,
            });
        }

        for (const expense of recurringExpenses) {
            const monthlyAmount = BudgetService.toMonthlyAmount(Number(expense.solde), expense.frequency);
            const amounts = BudgetService.toBudgetLineAmounts(monthlyAmount);

            lines.push({
                id: `recurring_${expense.id}`,
                source: 'recurring',
                label: expense.label,
                ...amounts,
                posteId: expense.poste?.id ?? null,
                posteLabel: expense.poste?.label ?? null,
                posteColor: expense.poste?.color ?? null,
            });
        }

        // Sort by poste then source
        lines.sort((a, b) => {
            const posteCompare = (a.posteLabel ?? 'Sans poste').localeCompare(b.posteLabel ?? 'Sans poste');
            if (posteCompare !== 0) return posteCompare;

            return (a.source === 'budget' ? 0 : 1) - (b.source === 'budget' ? 0 : 1);
        });

        return lines;
    }

    /**
     * Budget de dépenses mensuel par poste : somme des débits du budget unifié
     * (lignes de budget et dépenses récurrentes actives, ramenées au mois).
     * Les recettes prévues n'y entrent pas : ce montant se compare aux débits réalisés.
     */
    async getBudgetByPoste(accountId: number, posteIds?: number[]): Promise<Map<number, PosteBudget>> {
        const lines = await this.getUnifiedBudgetByPoste(accountId);

        const byPoste = new Map<number, PosteBudget>();
        for (const line of lines) {
            if (line.posteId === null || line.debit === 0 || (posteIds && !posteIds.includes(line.posteId))) {
                continue;
            }

            const existing = byPoste.get(line.posteId);
            if (existing) {
                existing.amount += line.debit;
            } else {
                byPoste.set(line.posteId, { label: line.posteLabel ?? "", color: line.posteColor ?? "", amount: line.debit });
            }
        }

        return byPoste;
    }

    /**
     * Compare le budget de chaque poste à ses dépenses des 12 derniers mois complets
     * (le mois en cours est exclu, il n'est pas terminé). La période commence au plus tôt
     * au mois de la première opération du compte, pour ne pas compter des mois vides.
     * Les règles des indices sont décrites dans {@link detectBudgetInsight}.
     * @param now Fixe le mois en cours (défaut : maintenant).
     */
    async getBudgetHistory(accountId: number, now: Date = new Date()): Promise<BudgetHistoryDto> {
        const periodEndExclusive = new Date(now.getFullYear(), now.getMonth(), 1);
        const firstOperationDate = await this.accountLineService.getFirstOperationDate(accountId);
        const yearStart = new Date(now.getFullYear(), now.getMonth() - HISTORY_MONTHS, 1);
        const firstOperationMonth = firstOperationDate
            ? new Date(firstOperationDate.getFullYear(), firstOperationDate.getMonth(), 1)
            : periodEndExclusive;
        const periodStart = firstOperationMonth > yearStart ? firstOperationMonth : yearStart;
        const monthKeys: string[] = [];
        for (let month = new Date(periodStart); month < periodEndExclusive; month = new Date(month.getFullYear(), month.getMonth() + 1, 1)) {
            monthKeys.push(BudgetService.toMonthKey(month.getFullYear(), month.getMonth() + 1));
        }

        const [budgetByPoste, flows] = await Promise.all([
            this.getBudgetByPoste(accountId),
            this.accountLineService.getMonthlyFlowsByPoste(accountId, periodStart, periodEndExclusive),
        ]);

        const postes = new Map<number, { label: string; color: string; flowsByMonth: Map<string, { debit: number; credit: number }> }>();
        for (const [posteId, budget] of budgetByPoste) {
            postes.set(posteId, { label: budget.label, color: budget.color, flowsByMonth: new Map() });
        }
        for (const flow of flows) {
            const poste = postes.get(flow.posteId) ?? { label: flow.posteLabel, color: flow.posteColor, flowsByMonth: new Map() };
            poste.flowsByMonth.set(BudgetService.toMonthKey(flow.year, flow.month), { debit: flow.debit, credit: flow.credit });
            postes.set(flow.posteId, poste);
        }

        const posteHistories: BudgetPosteHistoryDto[] = Array.from(postes.entries()).map(([posteId, poste]) => {
            const months = monthKeys.map((key) => poste.flowsByMonth.get(key) ?? { debit: 0, credit: 0 });
            const plannedMonthly = budgetByPoste.get(posteId)?.amount ?? 0;
            const actualTotal = months.reduce((sum, month) => sum + netSpend(month), 0);

            return {
                posteId,
                posteLabel: poste.label,
                posteColor: poste.color,
                plannedMonthly,
                actualTotal,
                monthlyAverage: monthKeys.length > 0 ? actualTotal / monthKeys.length : 0,
                activeMonths: months.filter((month) => netSpend(month) > 0).length,
                insight: detectBudgetInsight({ plannedMonthly, months }),
            };
        });

        return {
            periodStart: formatApiDate(periodStart),
            periodEnd: formatApiDate(new Date(periodEndExclusive.getFullYear(), periodEndExclusive.getMonth(), 0)),
            monthCount: monthKeys.length,
            postes: posteHistories.sort((a, b) => a.posteLabel.localeCompare(b.posteLabel)),
        };
    }

    async create(payload: SaveBudgetItemPayload, accountId: number): Promise<BudgetItemDto> {
        const poste = await this.resolvePoste(payload.posteId, accountId);

        const created = await this.budgetItemRepo.save({
            label: payload.label,
            amount: payload.amount,
            sortOrder: payload.sortOrder,
            isActive: payload.isActive ?? true,
            account: { id: accountId },
            poste,
        });

        const loaded = await this.budgetItemRepo.findOne({
            where: { id: created.id, account: { id: accountId } },
            relations: { poste: true },
        });

        if (!loaded) {
            throw notFound("BUDGET_ITEM_NOT_FOUND", "Ligne de budget introuvable");
        }

        return toBudgetItemDto(loaded);
    }

    async update(id: number, payload: SaveBudgetItemPayload, accountId: number): Promise<BudgetItemDto> {
        const existing = await this.budgetItemRepo.findOne({
            where: { id, account: { id: accountId } },
        });

        if (!existing) {
            throw notFound("BUDGET_ITEM_NOT_FOUND", "Ligne de budget introuvable");
        }

        const poste = await this.resolvePoste(payload.posteId, accountId);

        await this.budgetItemRepo.save({
            ...existing,
            label: payload.label,
            amount: payload.amount,
            isActive: payload.isActive ?? existing.isActive,
            sortOrder: payload.sortOrder,
            poste,
        });

        const loaded = await this.budgetItemRepo.findOne({
            where: { id, account: { id: accountId } },
            relations: { poste: true },
        });

        if (!loaded) {
            throw notFound("BUDGET_ITEM_NOT_FOUND", "Ligne de budget introuvable");
        }

        return toBudgetItemDto(loaded);
    }

    async delete(id: number, accountId: number): Promise<void> {
        const existing = await this.budgetItemRepo.findOne({
            where: { id, account: { id: accountId } },
        });

        if (!existing) {
            throw notFound("BUDGET_ITEM_NOT_FOUND", "Ligne de budget introuvable");
        }

        await this.budgetItemRepo.remove(existing);
    }

    private async resolvePoste(posteId: number | null | undefined, accountId: number): Promise<AccountLinePoste | null> {
        if (!posteId) {
            return null;
        }

        const poste = await this.posteService.getById(posteId, accountId);
        if (!poste) {
            throw badRequest("BUDGET_POSTE_INVALID", "Le poste fourni n'existe pas sur ce compte");
        }

        return poste;
    }

    /**
    * Convertit un montant en lignes de budget avec montant, débit et crédit.
    * @param amount Le montant à convertir en lignes de budget.
    * @returns Un objet contenant le montant, le débit et le crédit.
    */
    private static toBudgetLineAmounts(amount: number): BudgetLineAmounts {
        return {
            amount,
            debit: amount < 0 ? Math.abs(amount) : 0,
            credit: amount > 0 ? amount : 0,
        };
    }

    private static toMonthKey(year: number, month: number): string {
        return `${year}-${String(month).padStart(2, "0")}`;
    }

    /**
     * Convertit un montant selon la fréquence en montant mensuel.
     * @param amount Le montant à convertir.
     * @param frequency La fréquence du montant (weekly, monthly, quarterly, yearly).
     * @returns Le montant converti en montant mensuel.
     */
    private static toMonthlyAmount(amount: number, frequency: RecurringExpenseFrequency): number {
        switch (frequency) {
            case 'weekly':
                return amount * 4.34524;
            case 'quarterly':
                return amount / 3;
            case 'yearly':
                return amount / 12;
            case 'monthly':
            default:
                return amount;
        }
    }
}
