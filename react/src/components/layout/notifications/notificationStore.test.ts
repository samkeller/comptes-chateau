import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationDto } from "@chocosous/shared";
import NotificationService from "@/services/NotificationService";
import { areNotificationsFresh, dismissNotification, getNotifications, loadNotifications, markNotificationsSeen } from "./notificationStore";

const notification: NotificationDto = {
    key: "STATE:1", type: "STATE", severity: "info", title: "État", message: "",
    occurredAt: "2026-12-15T00:00:00.000Z", target: null, dismissed: false, seen: false,
};

describe("notificationStore", () => {
    const getAll = vi.spyOn(NotificationService.prototype, "getAll");

    beforeEach(async () => {
        vi.useFakeTimers();
        vi.spyOn(NotificationService.prototype, "markSeen").mockResolvedValue();
        vi.spyOn(NotificationService.prototype, "dismiss").mockResolvedValue();
        getAll.mockResolvedValue([notification]);
        await loadNotifications(1);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    /** Lance un chargement dont la réponse n'arrive qu'à l'appel de la fonction retournée. */
    function startSlowLoad(): () => Promise<NotificationDto[]> {
        let respond: (notifications: NotificationDto[]) => void = () => undefined;
        getAll.mockReturnValueOnce(new Promise((resolve) => { respond = resolve; }));
        const pending = loadNotifications(1);
        return () => {
            respond([notification]);
            return pending;
        };
    }

    it("stays fresh for one minute, then keeps the last known notifications", () => {
        vi.advanceTimersByTime(59_000);
        expect(areNotificationsFresh(1)).toBe(true);

        vi.advanceTimersByTime(1_000);
        expect(areNotificationsFresh(1)).toBe(false);
        expect(getNotifications(1)).toEqual([notification]);
    });

    it("never exposes the notifications of another user", () => {
        expect(getNotifications(2)).toEqual([]);
        expect(areNotificationsFresh(2)).toBe(false);
    });

    it("ignores a response requested before notifications were marked as seen", async () => {
        const finishLoad = startSlowLoad();

        await markNotificationsSeen(1, [notification.key]);

        expect(await finishLoad()).toEqual([{ ...notification, seen: true }]);
    });

    it("ignores a response older than a more recent request", async () => {
        const finishLoad = startSlowLoad();
        getAll.mockResolvedValueOnce([{ ...notification, seen: true }]);
        await loadNotifications(1);

        await finishLoad();

        expect(getNotifications(1)).toEqual([{ ...notification, seen: true }]);
    });

    it("remembers a dismissal without extending the freshness", async () => {
        vi.advanceTimersByTime(59_000);
        await dismissNotification(1, notification.key, Promise.resolve());
        vi.advanceTimersByTime(1_000);

        expect(getNotifications(1)).toEqual([{ ...notification, dismissed: true }]);
        expect(areNotificationsFresh(1)).toBe(false);
    });
});
