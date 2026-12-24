import { z } from "zod";

/** Schéma de validation pour la création ou la modification d'une ligne de budget. */
export const SaveBudgetItemSchema = z.object({
    label: z.string().trim().min(1),
    amount: z.number().finite(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int(),
    posteId: z.number().int().positive().nullable().optional(),
});

export type SaveBudgetItemPayload = z.infer<typeof SaveBudgetItemSchema>;

/** Poste associé à une ligne de budget, tel que renvoyé par l'API. */
export interface BudgetPosteDto {
    id: number;
    label: string;
    color: string;
}

/** Ligne de budget telle que renvoyée par l'API. */
export interface BudgetItemDto {
    id: number;
    label: string;
    amount: number;
    isActive: boolean;
    sortOrder: number;
    poste: BudgetPosteDto | null;
}

/** Ligne budgétaire unifiée, issue d'un BudgetItem ou d'une dépense récurrente. */
export interface UnifiedBudgetLine {
    id: string;
    source: "budget" | "recurring";
    label: string;
    /** Montant mensuel signe: negatif pour un debit, positif pour un credit. */
    amount: number;
    debit: number;
    credit: number;
    posteId: number | null;
    posteLabel: string | null;
    posteColor: string | null;
}

/**
 * Écart durable entre le budget d'un poste et ses dépenses réelles :
 * - `overBudget` : le poste dépense nettement plus que prévu ;
 * - `underBudget` : le poste dépense nettement moins que prévu (budget peut-être obsolète) ;
 * - `noBudget` : le poste dépense régulièrement sans aucun budget.
 */
export type BudgetInsightKind = "overBudget" | "underBudget" | "noBudget";

/** Historique des dépenses d'un poste, comparé à son budget mensuel. */
export interface BudgetPosteHistoryDto {
    posteId: number;
    posteLabel: string;
    posteColor: string;
    /** Budget de dépenses mensuel (lignes de budget et dépenses récurrentes actives). */
    plannedMonthly: number;
    /** Dépenses nettes du poste sur la période (débits moins remboursements). */
    actualTotal: number;
    /** `actualTotal` lissé sur les mois de la période. */
    monthlyAverage: number;
    /** Nombre de mois de la période où le poste a dépensé. */
    activeMonths: number;
    /** Indice à montrer à l'utilisateur, ou null si rien de net ne ressort. */
    insight: BudgetInsightKind | null;
}

/** Comparaison du budget aux dépenses des derniers mois complets. */
export interface BudgetHistoryDto {
    /** Premier jour du premier mois analysé (AAAA-MM-JJ). */
    periodStart: string;
    /** Dernier jour du dernier mois analysé (AAAA-MM-JJ), toujours avant le mois en cours. */
    periodEnd: string;
    monthCount: number;
    postes: BudgetPosteHistoryDto[];
}
