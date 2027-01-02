import crypto from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import { SeerrBootstrapPayloadSchema, SeerrProgressPayloadSchema, SeerrWebhookPayloadSchema } from "@chocosous/shared";
import { validateBody } from "../../core/middlewares/validate";
import SeerrWebhookService from "../services/SeerrWebhookService";

const SeerrWebhookRoutes = Router();

function requireWebhookToken(req: Request, res: Response, next: NextFunction): void {
    const secret = process.env.SEERR_WEBHOOK_SECRET;
    if (!secret) {
        res.status(503).json({ error: "Webhook not configured" });
        return;
    }

    const header = req.headers.authorization;
    const expected = `Bearer ${secret}`;
    if (!header || header.length !== expected.length
        || !crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected))) {
        res.sendStatus(401);
        return;
    }
    next();
}

/** Le bouton « Test » de Seerr envoie un payload sans média, que le schéma refuserait. */
function acknowledgeTestNotification(req: Request, res: Response, next: NextFunction): void {
    if (req.body?.notification_type === "TEST_NOTIFICATION") {
        res.sendStatus(204);
        return;
    }
    next();
}

SeerrWebhookRoutes.post(
    "/webhook",
    requireWebhookToken,
    acknowledgeTestNotification,
    validateBody(SeerrWebhookPayloadSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            await new SeerrWebhookService().handleWebhook(req.body);
            res.sendStatus(204);
        } catch (error) {
            next(error);
        }
    },
);

SeerrWebhookRoutes.post(
    "/progress",
    requireWebhookToken,
    validateBody(SeerrProgressPayloadSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            await new SeerrWebhookService().handleProgress(req.body);
            res.sendStatus(204);
        } catch (error) {
            next(error);
        }
    },
);

SeerrWebhookRoutes.post(
    "/bootstrap",
    requireWebhookToken,
    validateBody(SeerrBootstrapPayloadSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await new SeerrWebhookService().handleBootstrap(req.body);
            res.json(result);
        } catch (error) {
            next(error);
        }
    },
);

export default SeerrWebhookRoutes;
