import { z } from "zod";

export const PushSubscribeSchema = z.object({
    endpoint: z.string().url(),
    keys: z.object({
        p256dh: z.string().min(1),
        auth: z.string().min(1),
    }),
});

export type PushSubscribeInput = z.infer<typeof PushSubscribeSchema>;

export interface PushStatusDto {
    subscribed: boolean;
    vapidPublicKey: string;
}

// ── Préférences push par utilisateur ────────────────────────────────

export interface PushPreferencesDto {
    seerr_available: boolean;
    seerr_failed: boolean;
}

export const PUSH_PREFERENCE_DEFAULTS: PushPreferencesDto = {
    seerr_available: true,
    seerr_failed: true,
};

export type PushCategory = keyof PushPreferencesDto;

export const PushPreferencesSchema = z.object({
    seerr_available: z.boolean().optional(),
    seerr_failed: z.boolean().optional(),
});
