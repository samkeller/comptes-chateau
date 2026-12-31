import { z } from "zod";

export const NOTIFICATION_SEVERITIES = ["info", "medium", "high"] as const;
export type NotificationSeverity = typeof NOTIFICATION_SEVERITIES[number];

/** Écran vers lequel une notification redirige (le front résout la route). */
export type NotificationTarget =
    | { kind: "kanban"; taskId: number; tab?: "comments" }
    | { kind: "stocks" }
    | { kind: "accountDashboard"; accountId: number }
    | { kind: "accountChecks"; accountId: number }
    | { kind: "budgetOverview"; accountId: number }
    | { kind: "seerr" };

export interface NotificationDto {
    /**
     * Identifiant stable, utilisé pour marquer la notification comme vue ou ignorée.
     * Les notifications d'état incluent la date du jour : ce marquage vaut donc jusqu'au lendemain.
     */
    key: string;
    /** Type libre (ex. `ACCOUNT_NEGATIVE`), défini par le provider back qui l'émet. */
    type: string;
    severity: NotificationSeverity;
    title: string;
    message: string;
    /** Date ISO de l'événement (ou du calcul pour une notification d'état). */
    occurredAt: string;
    target: NotificationTarget | null;
    /** Ignorée par l'utilisateur : toujours renvoyée, pour l'historique. */
    dismissed: boolean;
    /** Déjà affichée à l'utilisateur dans le panneau : elle reste active mais ne compte plus dans le badge. */
    seen: boolean;
}

export const DismissNotificationSchema = z.object({
    key: z.string().trim().min(1).max(255),
});
export type DismissNotificationRequest = z.infer<typeof DismissNotificationSchema>;

/** Au-delà, le client envoie plusieurs requêtes. */
export const MAX_SEEN_KEYS_PER_REQUEST = 500;

export const MarkNotificationsSeenSchema = z.object({
    keys: z.array(DismissNotificationSchema.shape.key).min(1).max(MAX_SEEN_KEYS_PER_REQUEST),
});
export type MarkNotificationsSeenRequest = z.infer<typeof MarkNotificationsSeenSchema>;
