import axios from "axios";
import BaseService from "./BaseService";
import {
    MAX_SEEN_KEYS_PER_REQUEST,
    type DismissNotificationRequest,
    type MarkNotificationsSeenRequest,
    type NotificationDto,
} from "@chocosous/shared";

export default class NotificationService extends BaseService {
    /** Notifications de l'utilisateur connecté, les plus importantes d'abord. */
    getAll(): Promise<NotificationDto[]> {
        return axios.get<NotificationDto[]>(`${this.apiUrl}/notifications`).then((response) => response.data);
    }

    dismiss(key: string): Promise<void> {
        const body: DismissNotificationRequest = { key };
        return axios.post(`${this.apiUrl}/notifications/dismiss`, body).then(() => undefined);
    }

    async markSeen(keys: string[]): Promise<void> {
        for (let start = 0; start < keys.length; start += MAX_SEEN_KEYS_PER_REQUEST) {
            const body: MarkNotificationsSeenRequest = { keys: keys.slice(start, start + MAX_SEEN_KEYS_PER_REQUEST) };
            await axios.post(`${this.apiUrl}/notifications/seen`, body);
        }
    }
}
