import { Router, type Request, type Response, type NextFunction } from "express";
import { PUSH_PREFERENCE_DEFAULTS, PushPreferencesSchema, PushSubscribeSchema } from "@chocosous/shared";
import { AppDataSource } from "../../../db/dataSource";
import { validateBody } from "../../core/middlewares/validate";
import { User } from "../../core/entities/User";
import PushService from "../services/PushService";

const PushRoutes = Router();
const userRepo = AppDataSource.getRepository(User);

PushRoutes.get("/status", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.session.userId!;
        const endpoint = (req.query.endpoint as string) || "";
        const pushService = new PushService();
        const subscribed = endpoint ? await pushService.isSubscribed(userId, endpoint) : false;
        res.json({ subscribed, vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "" });
    } catch (error) {
        next(error);
    }
});

PushRoutes.post(
    "/subscribe",
    validateBody(PushSubscribeSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = req.session.userId!;
            const { endpoint, keys } = req.body;
            await new PushService().subscribe(userId, endpoint, keys.p256dh, keys.auth);
            res.sendStatus(204);
        } catch (error) {
            next(error);
        }
    },
);

PushRoutes.post("/unsubscribe", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { endpoint } = req.body;
        if (typeof endpoint === "string") {
            await new PushService().unsubscribe(endpoint);
        }
        res.sendStatus(204);
    } catch (error) {
        next(error);
    }
});

PushRoutes.get("/preferences", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await userRepo.findOneByOrFail({ id: req.session.userId! });
        res.json(user.pushPreferences ?? PUSH_PREFERENCE_DEFAULTS);
    } catch (error) {
        next(error);
    }
});

PushRoutes.put(
    "/preferences",
    validateBody(PushPreferencesSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await userRepo.findOneByOrFail({ id: req.session.userId! });
            user.pushPreferences = { ...PUSH_PREFERENCE_DEFAULTS, ...user.pushPreferences, ...req.body };
            await userRepo.save(user);
            res.json(user.pushPreferences);
        } catch (error) {
            next(error);
        }
    },
);

export default PushRoutes;
