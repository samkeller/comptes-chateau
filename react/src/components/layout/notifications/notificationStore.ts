import { useSyncExternalStore } from "react";
import type { NotificationDto } from "@chocosous/shared";
import NotificationService from "@/services/NotificationService";

/** La cloche est montée avec chaque page : en deçà de cette durée, naviguer ne relance pas d'appel. */
const FRESH_DURATION_MS = 60_000;

const NO_NOTIFICATIONS: NotificationDto[] = [];

interface NotificationState {
    userId: number | null;
    notifications: NotificationDto[];
    loadedAt: number;
}

/** Partagé par les cloches des pages successives : une réponse tardive met à jour celle qui est affichée. */
let state: NotificationState = { userId: null, notifications: NO_NOTIFICATIONS, loadedAt: 0 };
const listeners = new Set<() => void>();

/** Version des données : une réponse demandée avant un appel plus récent ou une action est périmée. */
let version = 0;

function setState(next: NotificationState): void {
    state = next;
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Dernières notifications connues de l'utilisateur, jamais celles d'un autre (changement de session). */
export function getNotifications(userId: number): NotificationDto[] {
    return state.userId === userId ? state.notifications : NO_NOTIFICATIONS;
}

export function useNotifications(userId: number): NotificationDto[] {
    return useSyncExternalStore(subscribe, () => getNotifications(userId));
}

export function areNotificationsFresh(userId: number): boolean {
    return state.userId === userId && Date.now() - state.loadedAt < FRESH_DURATION_MS;
}

/** Recharge les notifications et retourne celles à jour, même si une réponse périmée a été écartée. */
export async function loadNotifications(userId: number): Promise<NotificationDto[]> {
    const requestVersion = ++version;
    const notifications = await new NotificationService().getAll();
    if (requestVersion === version) setState({ userId, notifications, loadedAt: Date.now() });
    return getNotifications(userId);
}

/** Répercute une action de l'utilisateur, déjà enregistrée par le serveur, sans prolonger la fraîcheur des données. */
function patchNotifications(userId: number, keys: string[], patch: Partial<NotificationDto>): void {
    version++;
    if (state.userId !== userId) return;
    const patchedKeys = new Set(keys);
    setState({
        ...state,
        notifications: state.notifications.map((notification) => (
            patchedKeys.has(notification.key) ? { ...notification, ...patch } : notification
        )),
    });
}

export async function markNotificationsSeen(userId: number, keys: string[]): Promise<void> {
    await new NotificationService().markSeen(keys);
    patchNotifications(userId, keys, { seen: true });
}

/** @param animation - À attendre avant de retirer la notification de la liste active. */
export async function dismissNotification(userId: number, key: string, animation: Promise<void>): Promise<void> {
    await Promise.all([new NotificationService().dismiss(key), animation]);
    patchNotifications(userId, [key], { dismissed: true });
}
