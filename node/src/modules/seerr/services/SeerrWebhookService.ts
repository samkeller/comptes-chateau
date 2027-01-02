import type { SeerrBootstrapPayload, SeerrMediaType, SeerrProgressPayload, SeerrStatus, SeerrWebhookPayload } from "@chocosous/shared";
import { IsNull, Not, type EntityManager, type Repository } from "typeorm";
import { AppDataSource } from "../../../db/dataSource";
import customLog from "../../../jobs/customLog";
import NotificationService from "../../notifications/services/NotificationService";
import PushService from "../../push/services/PushService";
import { SeerrRequest } from "../entities/SeerrRequest";

const MEDIA_STATUS_MAP: Record<string, SeerrStatus> = {
    UNKNOWN: "pending",
    PENDING: "pending",
    PROCESSING: "processing",
    PARTIALLY_AVAILABLE: "partial",
    AVAILABLE: "available",
};

const NO_PROGRESS = {
    downloadedBytes: null,
    totalBytes: null,
    estimatedTimeLeft: null,
    issue: null,
};

const PUSH_WORTHY_TYPES = new Set(["MEDIA_AVAILABLE", "MEDIA_FAILED"]);

function resolveMediaType(raw: string): SeerrMediaType {
    return raw.toLowerCase() === "tv" ? "tv" : "movie";
}

function resolveStatus(payload: SeerrWebhookPayload): SeerrStatus {
    if (payload.notification_type.toUpperCase().includes("FAILED")) return "failed";
    return MEDIA_STATUS_MAP[payload.media_status.toUpperCase()] ?? "pending";
}

export default class SeerrWebhookService {
    private readonly repo: Repository<SeerrRequest>;
    private readonly notificationService: NotificationService;
    private readonly pushService: PushService;

    constructor(manager: EntityManager = AppDataSource.manager) {
        this.repo = manager.getRepository(SeerrRequest);
        this.notificationService = new NotificationService(manager);
        this.pushService = new PushService(manager);
    }

    async handleWebhook(payload: SeerrWebhookPayload): Promise<void> {
        const mediaType = resolveMediaType(payload.media_type);
        const status = resolveStatus(payload);

        const existing = await this.repo.findOne({ where: { tmdbId: payload.media_tmdbid, mediaType } });

        if (existing) {
            existing.status = status;
            existing.title = payload.subject || existing.title;
            existing.posterUrl = payload.image || existing.posterUrl;
            existing.seerrRequestId = payload.request_id ?? existing.seerrRequestId;
            if (status === "available" || status === "failed") {
                Object.assign(existing, NO_PROGRESS);
            }
            await this.repo.save(existing);
        } else {
            await this.repo.save(this.repo.create({
                tmdbId: payload.media_tmdbid,
                mediaType,
                title: payload.subject,
                posterUrl: payload.image || null,
                status,
                seerrRequestId: payload.request_id ?? null,
            }));
        }

        if (PUSH_WORTHY_TYPES.has(payload.notification_type.toUpperCase())) {
            await this.publishNotification(payload.subject, status, mediaType);
        }

        customLog("INFO", `Seerr webhook: ${payload.notification_type} → ${payload.subject} [${status}]`, "service");
    }

    async handleProgress(payload: SeerrProgressPayload): Promise<void> {
        for (const item of payload.items) {
            const target = { tmdbId: item.tmdbId, mediaType: item.mediaType };
            await this.repo.update(
                target,
                {
                    downloadedBytes: item.downloadedBytes,
                    totalBytes: item.totalBytes,
                    estimatedTimeLeft: item.estimatedTimeLeft,
                    issue: item.issue ?? null,
                },
            );
            // Seerr n'envoie pas de webhook au démarrage du téléchargement : la progression en tient lieu.
            await this.repo.update({ ...target, status: "pending" }, { status: "processing" });
        }
        await this.clearFinishedDownloads(payload);
    }

    /** Une demande sortie des files Radarr/Sonarr ne doit garder ni progression ni alerte périmées. */
    private async clearFinishedDownloads(payload: SeerrProgressPayload): Promise<void> {
        const active = new Set(payload.items.map((item) => `${item.mediaType}:${item.tmdbId}`));
        const tracked = await this.repo.find({ where: { totalBytes: Not(IsNull()) } });
        for (const request of tracked) {
            if (active.has(`${request.mediaType}:${request.tmdbId}`)) continue;
            await this.repo.update(request.id, NO_PROGRESS);
        }
    }

    async handleBootstrap(payload: SeerrBootstrapPayload): Promise<{ imported: number }> {
        let imported = 0;
        for (const item of payload.items) {
            const existing = await this.repo.findOne({ where: { tmdbId: item.tmdbId, mediaType: item.mediaType } });
            if (existing) continue;
            await this.repo.save(this.repo.create({
                tmdbId: item.tmdbId,
                mediaType: item.mediaType,
                title: item.title,
                posterUrl: item.posterUrl || null,
                status: item.status,
                seerrRequestId: item.seerrRequestId ?? null,
            }));
            imported++;
        }
        customLog("INFO", `Seerr bootstrap: imported ${imported}/${payload.items.length} items`, "service");
        return { imported };
    }

    private async publishNotification(title: string, status: SeerrStatus, mediaType: SeerrMediaType): Promise<void> {
        const isMovie = mediaType === "movie";
        const icon = isMovie ? "Le film" : "La série";

        if (status === "available") {
            const message = `${icon} est disponible dans Jellyfin`;
            await this.notificationService.publish({
                type: "SEERR_AVAILABLE",
                severity: "info",
                title,
                message,
                target: { kind: "seerr" },
            });
            await this.pushService.sendByCategory("seerr_available", { title, body: message, url: "/seerr" });
        } else if (status === "failed") {
            const message = `Le téléchargement a échoué`;
            await this.notificationService.publish({
                type: "SEERR_FAILED",
                severity: "medium",
                title,
                message,
                target: { kind: "seerr" },
            });
            await this.pushService.sendByCategory("seerr_failed", { title, body: message, url: "/seerr" });
        }
    }
}
