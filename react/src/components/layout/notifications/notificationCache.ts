import type { NotificationDto } from "@chocosous/shared";

/** La cloche est montée avec chaque page : en deçà de cette durée, naviguer ne relance pas d'appel. */
const FRESH_DURATION_MS = 60_000;

interface NotificationCacheEntry {
    userId: number;
    notifications: NotificationDto[];
    loadedAt: number;
}

let entry: NotificationCacheEntry | null = null;

/** Dernières notifications connues de l'utilisateur, jamais celles d'un autre (changement de session). */
export function getCachedNotifications(userId: number): NotificationDto[] | null {
    return entry?.userId === userId ? entry.notifications : null;
}

export function areCachedNotificationsFresh(userId: number): boolean {
    return entry?.userId === userId && Date.now() - entry.loadedAt < FRESH_DURATION_MS;
}

export function cacheNotifications(userId: number, notifications: NotificationDto[]): void {
    entry = { userId, notifications, loadedAt: Date.now() };
}

/** Répercute une notification ignorée sans prolonger la fraîcheur des données. */
export function cacheDismissal(userId: number, key: string): void {
    if (entry?.userId !== userId) return;
    entry = {
        ...entry,
        notifications: entry.notifications.map((notification) => (
            notification.key === key ? { ...notification, dismissed: true } : notification
        )),
    };
}
