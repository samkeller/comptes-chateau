import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationDto } from "@chocosous/shared";
import { areCachedNotificationsFresh, cacheDismissal, cacheNotifications, getCachedNotifications } from "./notificationCache";

const notification: NotificationDto = {
    key: "STATE:1", type: "STATE", severity: "info", title: "État", message: "",
    occurredAt: "2026-12-15T00:00:00.000Z", target: null, dismissed: false,
};

describe("notificationCache", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        cacheNotifications(1, [notification]);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("stays fresh for one minute, then keeps the last known notifications", () => {
        vi.advanceTimersByTime(59_000);
        expect(areCachedNotificationsFresh(1)).toBe(true);

        vi.advanceTimersByTime(1_000);
        expect(areCachedNotificationsFresh(1)).toBe(false);
        expect(getCachedNotifications(1)).toEqual([notification]);
    });

    it("never exposes the notifications of another user", () => {
        expect(getCachedNotifications(2)).toBeNull();
        expect(areCachedNotificationsFresh(2)).toBe(false);
    });

    it("remembers a dismissal without extending the freshness", () => {
        vi.advanceTimersByTime(59_000);
        cacheDismissal(1, notification.key);
        vi.advanceTimersByTime(1_000);

        expect(getCachedNotifications(1)).toEqual([{ ...notification, dismissed: true }]);
        expect(areCachedNotificationsFresh(1)).toBe(false);
    });
});
