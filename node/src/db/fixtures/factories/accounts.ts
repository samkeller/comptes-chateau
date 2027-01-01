import type { DeepPartial, EntityManager } from "typeorm";
import { Account } from "../../../modules/accounts/entities/Account";
import { AccountLine, AccountLineSource } from "../../../modules/accounts/entities/AccountLine";
import { AccountLineNature } from "../../../modules/accounts/entities/AccountLineNature";
import { AccountLinePoste } from "../../../modules/accounts/entities/AccountLinePoste";
import { AccountUser, AccountUserRole } from "../../../modules/accounts/entities/AccountUser";
import { BudgetItem } from "../../../modules/accounts/entities/BudgetItem";
import { RecurringExpense, RecurringExpenseFrequency } from "../../../modules/accounts/entities/RecurringExpense";
import { EntityFactory, type FactoryInput } from "../EntityFactory";

type AccountInput = FactoryInput<Account> & { ownerUserId?: number };

export class AccountFactory extends EntityFactory<Account, never, AccountInput> {
    constructor(manager: EntityManager) {
        super(manager, Account);
    }

    protected defaults(sequence: number): DeepPartial<Account> {
        return {
            label: `Compte ${sequence}`,
            baseLineAmount: 0,
            baseLineEffectiveDate: new Date("2000-01-01"),
            createdById: 1,
        };
    }

    protected toAttributes({ ownerUserId, ...attrs }: AccountInput): DeepPartial<Account> {
        if (ownerUserId !== undefined) {
            return { ...attrs, createdById: ownerUserId };
        }
        return attrs as DeepPartial<Account>;
    }

    async create(...[input]: [input?: AccountInput]): Promise<Account> {
        const account = await super.create(input);
        const userId = input?.ownerUserId ?? account.createdById;
        await this.manager.getRepository(AccountUser).save({
            accountId: account.id,
            userId,
            role: AccountUserRole.OWNER,
        });
        return account;
    }
}

export class AccountLineFactory extends EntityFactory<AccountLine, "accountId"> {
    constructor(manager: EntityManager) {
        super(manager, AccountLine);
    }

    protected defaults(sequence: number): DeepPartial<AccountLine> {
        return {
            label: `Opération ${sequence}`,
            debit: 0,
            credit: 0,
            isChecked: false,
            dateOperation: new Date(),
            dateValeur: null,
            source: AccountLineSource.MANUAL,
        };
    }
}

export class AccountLinePosteFactory extends EntityFactory<AccountLinePoste, "accountId"> {
    constructor(manager: EntityManager) {
        super(manager, AccountLinePoste);
    }

    protected defaults(sequence: number): DeepPartial<AccountLinePoste> {
        return { label: `Poste ${sequence}`, color: "#123456" };
    }
}

export class AccountLineNatureFactory extends EntityFactory<AccountLineNature> {
    constructor(manager: EntityManager) {
        super(manager, AccountLineNature);
    }

    protected defaults(sequence: number): DeepPartial<AccountLineNature> {
        return { label: `Nature ${sequence}`, color: "#654321", isHorsCompte: false };
    }
}

export type BudgetItemInput = Omit<DeepPartial<BudgetItem>, "account" | "poste"> & {
    accountId: number;
    posteId?: number | null;
};

/**
 * `BudgetItem` n'expose que ses relations (pas de colonnes `accountId` / `posteId`, volontairement :
 * `BudgetService.update` sauvegarde `{ ...existing, poste }`, une colonne en double y réécrirait l'ancien poste).
 * La factory accepte donc des ids, comme les autres, et les traduit en relations.
 */
export class BudgetItemFactory extends EntityFactory<BudgetItem, never, BudgetItemInput> {
    constructor(manager: EntityManager) {
        super(manager, BudgetItem);
    }

    protected defaults(sequence: number): DeepPartial<BudgetItem> {
        return { label: `Budget ${sequence}`, amount: -100, isActive: true, sortOrder: 0, poste: null };
    }

    protected toAttributes({ accountId, posteId, ...attributes }: BudgetItemInput): DeepPartial<BudgetItem> {
        return {
            ...attributes,
            account: { id: accountId },
            ...(posteId !== undefined && { poste: posteId === null ? null : { id: posteId } }),
        };
    }
}

export class RecurringExpenseFactory extends EntityFactory<RecurringExpense, "accountId"> {
    constructor(manager: EntityManager) {
        super(manager, RecurringExpense);
    }

    protected defaults(sequence: number): DeepPartial<RecurringExpense> {
        return {
            label: `Dépense récurrente ${sequence}`,
            solde: 10,
            isActive: true,
            nextOccurrence: new Date(),
            frequency: RecurringExpenseFrequency.MONTHLY,
            natureId: null,
            posteId: null,
        };
    }
}
