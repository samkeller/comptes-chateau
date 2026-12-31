import { PUSH_PREFERENCE_DEFAULTS, type PushCategory } from "@chocosous/shared";
import webpush from "web-push";
import type { EntityManager, Repository } from "typeorm";
import { AppDataSource } from "../../../db/dataSource";
import customLog from "../../../jobs/customLog";
import { User } from "../../core/entities/User";
import { PushSubscription } from "../entities/PushSubscription";

export interface PushPayload {
    title: string;
    body: string;
    url?: string;
    icon?: string;
}

function isConfigured(): boolean {
    return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}

function configure(): void {
    if (!isConfigured()) return;
    webpush.setVapidDetails(
        process.env.VAPID_SUBJECT!,
        process.env.VAPID_PUBLIC_KEY!,
        process.env.VAPID_PRIVATE_KEY!,
    );
}

let configured = false;

export default class PushService {
    private readonly repo: Repository<PushSubscription>;
    private readonly userRepo: Repository<User>;

    constructor(manager: EntityManager = AppDataSource.manager) {
        this.repo = manager.getRepository(PushSubscription);
        this.userRepo = manager.getRepository(User);
        if (!configured) {
            configure();
            configured = true;
        }
    }

    async subscribe(userId: number, endpoint: string, p256dh: string, auth: string): Promise<void> {
        const existing = await this.repo.findOne({ where: { endpoint } });
        if (existing) {
            existing.userId = userId;
            existing.p256dh = p256dh;
            existing.auth = auth;
            await this.repo.save(existing);
        } else {
            await this.repo.save(this.repo.create({ userId, endpoint, p256dh, auth }));
        }
    }

    async unsubscribe(endpoint: string): Promise<void> {
        await this.repo.delete({ endpoint });
    }

    async isSubscribed(userId: number, endpoint: string): Promise<boolean> {
        return await this.repo.exists({ where: { userId, endpoint } });
    }

    async sendByCategory(category: PushCategory, payload: PushPayload): Promise<void> {
        if (!isConfigured()) return;

        const subscriptions = await this.repo.find({ relations: { user: true } });
        const eligible = subscriptions.filter((sub) => {
            const prefs = sub.user?.pushPreferences ?? PUSH_PREFERENCE_DEFAULTS;
            return prefs[category] !== false;
        });

        await this.sendToSubscriptions(eligible, payload);
    }

    async sendToAll(payload: PushPayload): Promise<void> {
        if (!isConfigured()) return;
        const subscriptions = await this.repo.find();
        await this.sendToSubscriptions(subscriptions, payload);
    }

    private async sendToSubscriptions(subscriptions: PushSubscription[], payload: PushPayload): Promise<void> {
        const stale: number[] = [];

        await Promise.allSettled(subscriptions.map(async (sub) => {
            try {
                await webpush.sendNotification(
                    { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
                    JSON.stringify(payload),
                    { TTL: 86400 },
                );
            } catch (err: unknown) {
                const statusCode = (err as { statusCode?: number }).statusCode;
                if (statusCode === 404 || statusCode === 410) {
                    stale.push(sub.id);
                } else {
                    customLog("ERROR", `Push failed for subscription ${sub.id}: ${String(err)}`, "service");
                }
            }
        }));

        if (stale.length > 0) {
            await this.repo.delete(stale);
            customLog("INFO", `Cleaned ${stale.length} stale push subscription(s)`, "service");
        }
    }
}
