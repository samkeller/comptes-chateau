import z from "zod";

export const AccountMemberDtoSchema = z.object({
    userId: z.number().int().positive(),
    username: z.string(),
    avatar: z.string(),
    role: z.enum(["owner", "member"]),
});

export type AccountMemberDto = z.infer<typeof AccountMemberDtoSchema>;

/**
 * DTO exposé par l'API — liste des comptes.
 */
export const AccountDtoSchema = z.object({
    id: z.number().int().nonnegative(),
    label: z.string(),
});

export type AccountDto = z.infer<typeof AccountDtoSchema>;

/**
 * DTO détaillé — écran de gestion d'un compte.
 */
export const AccountDetailDtoSchema = z.object({
    id: z.number().int().nonnegative(),
    label: z.string(),
    bank: z.string().nullable(),
    baseLineAmount: z.number(),
    baseLineEffectiveDate: z.string(),
    members: z.array(AccountMemberDtoSchema),
    createdBy: z.object({ userId: z.number(), username: z.string() }),
});

export type AccountDetailDto = z.infer<typeof AccountDetailDtoSchema>;

/**
 * Payload de création / modification d'un compte.
 */
export const SaveAccountSchema = z.object({
    label: z.string().min(1).max(255),
    bank: z.string().max(100).nullable().optional(),
    baseLineAmount: z.number().optional(),
    baseLineEffectiveDate: z.string().optional(),
    memberUserIds: z.array(z.number().int().positive()).min(1, "Un compte doit avoir au moins un membre"),
});

export type SaveAccountPayload = z.infer<typeof SaveAccountSchema>;

/**
 * Résumé pour la suppression.
 */
export interface AccountDeletionSummary {
    accountId: number;
    label: string;
    operationsCount: number;
    uncheckedOperationsCount: number;
    recurringExpensesCount: number;
    budgetItemsCount: number;
    rulesCount: number;
    currentBalance: number;
}