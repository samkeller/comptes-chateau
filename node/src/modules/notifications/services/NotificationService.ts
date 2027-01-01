import type { NotificationDto, NotificationSeverity } from "@chocosous/shared";
import { subDays } from "date-fns";
import { Brackets, LessThan, type EntityManager, type Repository } from "typeorm";
import { AppDataSource } from "../../../db/dataSource";
import customLog from "../../../jobs/customLog";
import { Notification } from "../entities/Notification";
import { NotificationDismissal } from "../entities/NotificationDismissal";
import { NotificationView } from "../entities/NotificationView";
import { toNotificationDraft } from "../mappers/NotificationMapper";
import { notificationProviders } from "../providers";
import type { NotificationContent, NotificationContext, NotificationDraft, NotificationProvider } from "../NotificationProvider";

export interface PublishNotificationInput extends NotificationContent {
    /** Destinataires ; omis = tous les utilisateurs. */
    recipientUserIds?: number[];
    /** Auteur de l'action, jamais notifié lui-même. */
    actorUserId?: number | null;
}

/** Au-delà, une notification événementielle n'est plus affichée, puis est purgée. */
const EVENT_RETENTION_DAYS = 30;

const SEVERITY_RANK: Record<NotificationSeverity, number> = { high: 0, medium: 1, info: 2 };

/** Actives d'abord, puis par sévérité, puis les plus récentes. */
function byMostImportant(a: NotificationDto, b: NotificationDto): number {
    return Number(a.dismissed) - Number(b.dismissed)
        || SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
        || b.occurredAt.localeCompare(a.occurredAt);
}

export default class NotificationService {
    private readonly notificationRepo: Repository<Notification>;
    private readonly dismissalRepo: Repository<NotificationDismissal>;
    private readonly viewRepo: Repository<NotificationView>;

    constructor(
        private readonly manager: EntityManager = AppDataSource.manager,
        private readonly providers: NotificationProvider[] = notificationProviders,
    ) {
        this.notificationRepo = manager.getRepository(Notification);
        this.dismissalRepo = manager.getRepository(NotificationDismissal);
        this.viewRepo = manager.getRepository(NotificationView);
    }

    /** Publie une notification événementielle (persistée). */
    async publish({ recipientUserIds, actorUserId = null, ...content }: PublishNotificationInput): Promise<void> {
        const recipients = recipientUserIds === undefined ? [null] : [...new Set(recipientUserIds)];
        if (recipients.length === 0) return;

        await this.notificationRepo.save(recipients.map((recipientUserId) => this.notificationRepo.create({
            ...content,
            recipientUserId,
            actorUserId,
        })));
    }

    /** Ignore une notification pour cet utilisateur (idempotent). */
    async dismiss(userId: number, key: string): Promise<void> {
        await this.dismissalRepo.createQueryBuilder()
            .insert()
            .values({ userId, key })
            .orIgnore()
            .execute();
    }

    /** Marque des notifications comme vues par cet utilisateur (idempotent). */
    async markSeen(userId: number, keys: string[]): Promise<void> {
        await this.viewRepo.createQueryBuilder()
            .insert()
            .values([...new Set(keys)].map((key) => ({ userId, key })))
            .orIgnore()
            .execute();
    }

    /**
     * Supprime les événements qui ne sont plus affichés, et les « ignorées » et « vues » devenues sans objet.
     * Même durée pour tous : une notification est toujours marquée après sa création, son marquage
     * lui survit donc ; celui d'un état ne sert que le jour même (sa clé change chaque jour).
     */
    async purgeExpired(now: Date = new Date()): Promise<{ notifications: number; dismissals: number; views: number }> {
        const expired = { createdAt: LessThan(subDays(now, EVENT_RETENTION_DAYS)) };
        const notifications = await this.notificationRepo.delete(expired);
        const dismissals = await this.dismissalRepo.delete(expired);
        const views = await this.viewRepo.delete(expired);
        return {
            notifications: notifications.affected ?? 0,
            dismissals: dismissals.affected ?? 0,
            views: views.affected ?? 0,
        };
    }

    /** Notifications de l'utilisateur : événements reçus + états calculés par les providers. */
    async getForUser(userId: number, now: Date = new Date()): Promise<NotificationDto[]> {
        const [events, states, dismissedKeys, seenKeys] = await Promise.all([
            this.getEvents(userId, now),
            this.collectFromProviders({ now, manager: this.manager, userId }),
            this.getKeys(this.dismissalRepo, userId),
            this.getKeys(this.viewRepo, userId),
        ]);

        return [...events, ...states]
            .map((notification) => ({
                ...notification,
                dismissed: dismissedKeys.has(notification.key),
                seen: seenKeys.has(notification.key),
            }))
            .sort(byMostImportant);
    }

    /** Un provider en échec est journalisé puis ignoré : il ne doit pas masquer les autres notifications. */
    private async collectFromProviders(context: NotificationContext): Promise<NotificationDraft[]> {
        const results = await Promise.allSettled(this.providers.map((provider) => provider.collect(context)));

        return results.flatMap((result, index) => {
            if (result.status === "fulfilled") return result.value;
            const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
            customLog("ERROR", `Notification provider "${this.providers[index].name}" failed: ${reason}`, "service");
            return [];
        });
    }

    private async getKeys(repo: Repository<NotificationDismissal | NotificationView>, userId: number): Promise<Set<string>> {
        const markers = await repo.find({ where: { userId }, select: { key: true } });
        return new Set(markers.map((marker) => marker.key));
    }

    private async getEvents(userId: number, now: Date): Promise<NotificationDraft[]> {
        const events = await this.notificationRepo.createQueryBuilder("notification")
            .where("notification.createdAt >= :since", { since: subDays(now, EVENT_RETENTION_DAYS) })
            .andWhere(new Brackets((qb) => qb
                .where("notification.recipientUserId IS NULL")
                .orWhere("notification.recipientUserId = :userId", { userId })))
            .andWhere(new Brackets((qb) => qb
                .where("notification.actorUserId IS NULL")
                .orWhere("notification.actorUserId <> :userId", { userId })))
            .getMany();

        return events.map(toNotificationDraft);
    }
}
