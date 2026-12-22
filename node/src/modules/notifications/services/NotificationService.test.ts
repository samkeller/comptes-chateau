import { describe, expect, it } from "vitest";
import { addDays, subDays } from "date-fns";
import { TEST_ACCOUNT_ID, TEST_USER_ID, testDataSource, fixtures } from "../../../tests/testDbSetup";
import { formatApiDate } from "../../../utils/DateUtils";
import AccountLineService from "../../accounts/services/AccountLineService";
import JobExecutionLogService from "../../core/services/JobExecutionLogService";
import { BACKUP_DB_JOB_NAME } from "../../../jobs/backupDb";
import type { NotificationDraft, NotificationProvider } from "../NotificationProvider";
import { Notification } from "../entities/Notification";
import { NotificationDismissal } from "../entities/NotificationDismissal";
import { NotificationView } from "../entities/NotificationView";
import NotificationService from "./NotificationService";

const NOW = new Date();

async function createOtherUser(): Promise<number> {
    const user = await fixtures.users.create({ username: "gaelle" });
    return user.id;
}

function staticProvider(notifications: NotificationDraft[]): NotificationProvider {
    return { name: "static", collect: async () => notifications };
}

const event = {
    type: "KANBAN_TASK_COMMENTED",
    severity: "info" as const,
    title: "Nouveau commentaire",
    message: "Sur « Courses »",
    target: { kind: "kanban" as const, taskId: 4 },
};

describe("NotificationService", () => {
    it("shows a broadcast event to every user except its author", async () => {
        const otherUserId = await createOtherUser();
        const service = new NotificationService(testDataSource.manager, []);

        await service.publish({ ...event, actorUserId: otherUserId });

        expect(await service.getForUser(TEST_USER_ID, NOW)).toEqual([
            expect.objectContaining({ type: "KANBAN_TASK_COMMENTED", title: "Nouveau commentaire", target: { kind: "kanban", taskId: 4 } }),
        ]);
        expect(await service.getForUser(otherUserId, NOW)).toEqual([]);
    });

    it("shows a targeted event only to its recipients", async () => {
        const otherUserId = await createOtherUser();
        const service = new NotificationService(testDataSource.manager, []);

        await service.publish({ ...event, type: "KANBAN_TASK_ASSIGNED", recipientUserIds: [otherUserId] });

        expect(await service.getForUser(TEST_USER_ID, NOW)).toEqual([]);
        expect(await service.getForUser(otherUserId, NOW)).toEqual([expect.objectContaining({ type: "KANBAN_TASK_ASSIGNED" })]);
    });

    it("merges events with provider notifications, most severe first then most recent", async () => {
        const service = new NotificationService(testDataSource.manager, [
            staticProvider([
                { key: "B", type: "B", severity: "medium", title: "B", message: "", occurredAt: "2026-01-01T00:00:00.000Z", target: null },
                { key: "A", type: "A", severity: "high", title: "A", message: "", occurredAt: "2026-01-01T00:00:00.000Z", target: null },
                { key: "C", type: "C", severity: "medium", title: "C", message: "", occurredAt: "2026-02-01T00:00:00.000Z", target: null },
            ]),
        ]);
        await service.publish(event);

        const titles = (await service.getForUser(TEST_USER_ID, NOW)).map((notification) => notification.title);

        expect(titles).toEqual(["A", "C", "B", "Nouveau commentaire"]);
    });

    it("flags a dismissed notification for that user only, ranked after the active ones, and tolerates dismissing twice", async () => {
        const otherUserId = await createOtherUser();
        const service = new NotificationService(testDataSource.manager, [
            staticProvider([{ key: "STATE:1", type: "STATE", severity: "high", title: "État", message: "", occurredAt: NOW.toISOString(), target: null }]),
        ]);
        await service.publish(event);
        const eventKey = (await service.getForUser(TEST_USER_ID, NOW)).find((notification) => notification.type === event.type)!.key;

        await service.dismiss(TEST_USER_ID, eventKey);
        await service.dismiss(TEST_USER_ID, "STATE:1");
        await service.dismiss(TEST_USER_ID, "STATE:1");

        await service.publish({ ...event, title: "Encore active" });

        expect((await service.getForUser(TEST_USER_ID, NOW)).map(({ title, dismissed }) => ({ title, dismissed }))).toEqual([
            { title: "Encore active", dismissed: false },
            { title: "État", dismissed: true },
            { title: "Nouveau commentaire", dismissed: true },
        ]);
        expect((await service.getForUser(otherUserId, NOW)).every((notification) => !notification.dismissed)).toBe(true);
    });

    it("still returns the other notifications when a provider fails", async () => {
        const failingProvider: NotificationProvider = { name: "broken", collect: async () => { throw new Error("boom"); } };
        const service = new NotificationService(testDataSource.manager, [
            failingProvider,
            staticProvider([{ key: "OK", type: "OK", severity: "info", title: "OK", message: "", occurredAt: NOW.toISOString(), target: null }]),
        ]);

        expect(await service.getForUser(TEST_USER_ID, NOW)).toEqual([expect.objectContaining({ key: "OK" })]);
    });

    it("purges events, dismissals and views older than 30 days and keeps the recent ones", async () => {
        const service = new NotificationService(testDataSource.manager, []);
        const notificationRepo = testDataSource.getRepository(Notification);
        const dismissalRepo = testDataSource.getRepository(NotificationDismissal);
        await notificationRepo.save([
            { ...event, title: "Ancienne", createdAt: subDays(NOW, 31) },
            { ...event, title: "Récente", createdAt: subDays(NOW, 29) },
        ]);
        await dismissalRepo.save([
            { userId: TEST_USER_ID, key: "STATE:ancienne", createdAt: subDays(NOW, 31) },
            { userId: TEST_USER_ID, key: "STATE:récente", createdAt: subDays(NOW, 29) },
        ]);

        const viewRepo = testDataSource.getRepository(NotificationView);
        await viewRepo.save([
            { userId: TEST_USER_ID, key: "STATE:ancienne", createdAt: subDays(NOW, 31) },
            { userId: TEST_USER_ID, key: "STATE:récente", createdAt: subDays(NOW, 29) },
        ]);

        await service.purgeExpired(NOW);

        expect((await notificationRepo.find()).map(({ title }) => title)).toEqual(["Récente"]);
        expect((await dismissalRepo.find()).map(({ key }) => key)).toEqual(["STATE:récente"]);
        expect((await viewRepo.find()).map(({ key }) => key)).toEqual(["STATE:récente"]);
    });

    it("flags a notification as seen for that user only, without dismissing it, and tolerates repeats", async () => {
        const otherUserId = await createOtherUser();
        const service = new NotificationService(testDataSource.manager, []);
        await service.publish(event);
        const [{ key }] = await service.getForUser(TEST_USER_ID, NOW);

        await service.markSeen(TEST_USER_ID, [key, key]);
        await service.markSeen(TEST_USER_ID, [key]);

        expect(await service.getForUser(TEST_USER_ID, NOW)).toEqual([expect.objectContaining({ key, seen: true, dismissed: false })]);
        expect(await service.getForUser(otherUserId, NOW)).toEqual([expect.objectContaining({ key, seen: false })]);
    });

    describe("with the registered providers", () => {
        it("reports expired and soon-to-expire stock, a failed job and an overdrawn account", async () => {
            const location = await fixtures.stockLocations.create({ label: "Cuisine" });
            const [milk, butter, rice] = await fixtures.stockItems.createEach([
                { label: "Lait", defaultUnit: "L" },
                { label: "Beurre", defaultUnit: "g" },
                { label: "Riz", defaultUnit: "g" },
            ]);
            const unit = { locationId: location.id, quantity: 1, unit: "u" };
            await fixtures.stockUnits.createEach([
                { ...unit, itemId: milk.id, expirationDate: formatApiDate(subDays(NOW, 1)) },
                { ...unit, itemId: milk.id, expirationDate: formatApiDate(addDays(NOW, 3)) },
                { ...unit, itemId: butter.id, expirationDate: formatApiDate(NOW) },
                { ...unit, itemId: rice.id, expirationDate: formatApiDate(addDays(NOW, 90)) },
            ]);
            await new JobExecutionLogService(testDataSource.manager).logError("nightly-cron", "boom");
            await new AccountLineService(testDataSource.manager).saveAll([{
                label: "Gros achat",
                debit: 500,
                credit: 0,
                dateOperation: subDays(NOW, 1),
                isChecked: true,
                dateValeur: subDays(NOW, 1),
                accountId: TEST_ACCOUNT_ID,
            }]);

            const notifications = await new NotificationService().getForUser(TEST_USER_ID, NOW);

            expect(notifications).toEqual(expect.arrayContaining([
                expect.objectContaining({ type: "STOCK_EXPIRED", message: "Lait" }),
                expect.objectContaining({ type: "STOCK_EXPIRING_SOON", message: "Beurre" }),
                expect.objectContaining({ type: "JOB_FAILED", message: expect.stringContaining("nightly-cron") }),
                expect.objectContaining({ type: "ACCOUNT_NEGATIVE", target: { kind: "accountDashboard", accountId: TEST_ACCOUNT_ID } }),
            ]));
            expect(notifications).toHaveLength(4);
        });

        it("only considers the latest outcome of each job: a backup re-run successfully is no longer failed", async () => {
            const logService = new JobExecutionLogService(testDataSource.manager);
            await logService.logError(BACKUP_DB_JOB_NAME, "boom");
            await logService.logSuccess(BACKUP_DB_JOB_NAME, "ok");
            await logService.logInfo(BACKUP_DB_JOB_NAME, "Temporary directory removed");

            const notifications = await new NotificationService().getForUser(TEST_USER_ID, NOW);

            expect(notifications.map((notification) => notification.type)).toEqual(["BACKUP_SUCCEEDED"]);
        });
    });
});
