import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fixtures, testDataSource } from "../../../tests/testDbSetup";
import { createTestApp } from "../../../tests/testApp";
import { SeerrRequest } from "../entities/SeerrRequest";

const AUTHORIZATION = "Bearer secret-de-test";

const progressItem = {
    tmdbId: 550,
    mediaType: "movie",
    downloadedBytes: 250,
    totalBytes: 1000,
    estimatedTimeLeft: "00:12:34",
};

describe("Seerr webhook routes", () => {
    let app: ReturnType<typeof createTestApp>;

    beforeAll(async () => {
        vi.stubEnv("SEERR_WEBHOOK_SECRET", "secret-de-test");
        const { default: routes } = await import("./SeerrWebhookController");
        app = createTestApp("/seerr", routes);
    });

    afterAll(() => { vi.unstubAllEnvs(); });

    const sendProgress = (items: object[] = [progressItem]) => request(app)
        .post("/seerr/progress")
        .set("Authorization", AUTHORIZATION)
        .send({ items });

    const findRequest = () => testDataSource.manager.findOneByOrFail(SeerrRequest, { tmdbId: 550 });

    it("marks a pending request as processing when progress arrives", async () => {
        await fixtures.seerrRequests.create({ tmdbId: 550, status: "pending" });

        expect((await sendProgress()).status).toBe(204);

        const saved = await findRequest();
        expect(saved.status).toBe("processing");
        expect(Number(saved.downloadedBytes)).toBe(250);
        expect(Number(saved.totalBytes)).toBe(1000);
    });

    it("keeps the status of an already available request", async () => {
        await fixtures.seerrRequests.create({ tmdbId: 550, status: "available" });

        await sendProgress();

        expect((await findRequest()).status).toBe("available");
    });

    it("stores the issue, then clears it once resolved", async () => {
        await fixtures.seerrRequests.create({ tmdbId: 550, status: "processing" });

        await sendProgress([{ ...progressItem, issue: "Manual Import required" }]);
        expect((await findRequest()).issue).toBe("Manual Import required");

        await sendProgress();
        expect((await findRequest()).issue).toBeNull();
    });

    it("clears progress and issue when the download leaves the queue", async () => {
        await fixtures.seerrRequests.create({ tmdbId: 550, status: "processing" });
        await sendProgress([{ ...progressItem, issue: "Manual Import required" }]);

        expect((await sendProgress([])).status).toBe(204);

        expect(await findRequest()).toMatchObject({ status: "processing", downloadedBytes: null, totalBytes: null, issue: null });
    });

    it("accepts the Seerr test notification, which carries no media", async () => {
        const response = await request(app)
            .post("/seerr/webhook")
            .set("Authorization", AUTHORIZATION)
            .send({ notification_type: "TEST_NOTIFICATION", subject: "Test", media_type: "", media_tmdbid: "", media_status: "", request_id: "" });

        expect(response.status).toBe(204);
    });

    it("rejects a token sent without the Bearer prefix", async () => {
        const response = await request(app).post("/seerr/progress").set("Authorization", "secret-de-test").send({ items: [] });

        expect(response.status).toBe(401);
    });
});
