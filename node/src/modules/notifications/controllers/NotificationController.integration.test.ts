import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "../../../tests/testApp";
import NotificationService from "../services/NotificationService";

describe("NotificationController integration", () => {
    let app: ReturnType<typeof createTestApp>;

    beforeAll(async () => {
        const { default: notificationRoutes } = await import("./NotificationController");
        app = createTestApp("/notifications", notificationRoutes);
    });

    it("lists the connected user's notifications, then flags one as dismissed", async () => {
        await new NotificationService().publish({
            type: "KANBAN_TASK_COMMENTED",
            severity: "info",
            title: "Nouveau commentaire",
            message: "Sur « Courses »",
            target: { kind: "kanban", taskId: 4 },
        });

        const listed = await request(app).get("/notifications");

        expect(listed.status).toBe(200);
        expect(listed.body).toEqual([expect.objectContaining({ type: "KANBAN_TASK_COMMENTED", target: { kind: "kanban", taskId: 4 }, dismissed: false })]);

        const dismissed = await request(app).post("/notifications/dismiss").send({ key: listed.body[0].key });
        const listedAgain = await request(app).get("/notifications");

        expect(dismissed.status).toBe(204);
        expect(listedAgain.body).toEqual([expect.objectContaining({ key: listed.body[0].key, dismissed: true })]);
    });

    it("flags notifications as seen", async () => {
        await new NotificationService().publish({ type: "TEST", severity: "info", title: "Test", message: "", target: null });
        const [{ key }] = (await request(app).get("/notifications")).body;

        const response = await request(app).post("/notifications/seen").send({ keys: [key] });

        expect(response.status).toBe(204);
        expect((await request(app).get("/notifications")).body).toEqual([expect.objectContaining({ key, seen: true, dismissed: false })]);
    });

    it("rejects an empty list of seen notifications", async () => {
        const response = await request(app).post("/notifications/seen").send({ keys: [] });

        expect(response.status).toBe(400);
    });

    it("rejects a dismissal without key", async () => {
        const response = await request(app).post("/notifications/dismiss").send({ key: "  " });

        expect(response.status).toBe(400);
    });
});
