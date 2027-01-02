import { z } from "zod";

// ── Types ────────────────────────────────────────────────────────────

export const SEERR_MEDIA_TYPES = ["movie", "tv"] as const;
export type SeerrMediaType = (typeof SEERR_MEDIA_TYPES)[number];

export const SEERR_STATUSES = ["pending", "processing", "partial", "available", "failed"] as const;
export type SeerrStatus = (typeof SEERR_STATUSES)[number];

// ── DTO renvoyé au front ─────────────────────────────────────────────

export interface SeerrRequestDto {
    id: number;
    tmdbId: number;
    mediaType: SeerrMediaType;
    title: string;
    posterUrl: string | null;
    status: SeerrStatus;
    /** Octets déjà téléchargés (renseigné par l'agent homelab, absent sinon). */
    downloadedBytes: number | null;
    /** Taille totale en octets. */
    totalBytes: number | null;
    /** Durée restante estimée, format libre (ex. "00:12:34"). */
    estimatedTimeLeft: string | null;
    /** Message de Radarr/Sonarr quand le téléchargement demande une intervention humaine. */
    issue: string | null;
    createdAt: string;
    updatedAt: string;
}

// ── Webhook entrant (Seerr → Railway) ────────────────────────────────

export const SeerrWebhookPayloadSchema = z.object({
    notification_type: z.string(),
    subject: z.string(),
    message: z.string().optional().default(""),
    image: z.string().optional().default(""),
    media_type: z.string(),
    media_tmdbid: z.coerce.number().int().positive(),
    media_status: z.string(),
    request_id: z.coerce.number().int().positive().optional(),
    requestedBy_username: z.string().optional().default(""),
});

export type SeerrWebhookPayload = z.infer<typeof SeerrWebhookPayloadSchema>;

// ── Progression poussée par l'agent homelab ──────────────────────────

export const SeerrProgressItemSchema = z.object({
    tmdbId: z.number().int().positive(),
    mediaType: z.enum(SEERR_MEDIA_TYPES),
    downloadedBytes: z.number().nonnegative(),
    totalBytes: z.number().positive(),
    estimatedTimeLeft: z.string(),
    /** Absent ou null : rien à signaler. */
    issue: z.string().max(1000).nullish(),
});

/** État complet des files : une demande absente de `items` n'est plus en téléchargement. */
export const SeerrProgressPayloadSchema = z.object({
    items: z.array(SeerrProgressItemSchema).max(200),
});

export type SeerrProgressPayload = z.infer<typeof SeerrProgressPayloadSchema>;

// ── Bootstrap (import initial depuis Seerr) ─────────────────────────

export const SeerrBootstrapItemSchema = z.object({
    tmdbId: z.number().int().positive(),
    mediaType: z.enum(SEERR_MEDIA_TYPES),
    title: z.string().min(1),
    posterUrl: z.string().optional().default(""),
    status: z.enum(SEERR_STATUSES),
    seerrRequestId: z.number().int().positive().optional(),
});

export const SeerrBootstrapPayloadSchema = z.object({
    items: z.array(SeerrBootstrapItemSchema).max(500),
});

export type SeerrBootstrapPayload = z.infer<typeof SeerrBootstrapPayloadSchema>;
