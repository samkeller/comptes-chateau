import axios from "axios";
import type { PushPreferencesDto, PushStatusDto } from "@chocosous/shared";
import BaseService from "./BaseService";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(base64);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
}

export default class PushNotificationService extends BaseService {
    async getStatus(): Promise<PushStatusDto> {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        const { data } = await axios.get<PushStatusDto>(`${this.apiUrl}/push/status`, {
            params: { endpoint: sub?.endpoint ?? "" },
        });
        return data;
    }

    async subscribe(): Promise<void> {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") throw new Error("Permission refusée");

        const { vapidPublicKey } = await this.getStatus();
        if (!vapidPublicKey) throw new Error("VAPID non configuré côté serveur");

        const reg = await navigator.serviceWorker.ready;
        const subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });

        const json = subscription.toJSON();
        await axios.post(`${this.apiUrl}/push/subscribe`, {
            endpoint: json.endpoint,
            keys: { p256dh: json.keys!.p256dh, auth: json.keys!.auth },
        });
    }

    async unsubscribe(): Promise<void> {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (!sub) return;

        await axios.post(`${this.apiUrl}/push/unsubscribe`, { endpoint: sub.endpoint });
        await sub.unsubscribe();
    }

    async getPreferences(): Promise<PushPreferencesDto> {
        const { data } = await axios.get<PushPreferencesDto>(`${this.apiUrl}/push/preferences`);
        return data;
    }

    async updatePreferences(prefs: Partial<PushPreferencesDto>): Promise<PushPreferencesDto> {
        const { data } = await axios.put<PushPreferencesDto>(`${this.apiUrl}/push/preferences`, prefs);
        return data;
    }
}
