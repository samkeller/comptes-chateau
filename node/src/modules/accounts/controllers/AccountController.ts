import { Request, Response, Router } from "express";
import AccountService from "../services/AccountService";
import requireUserId from "../utils/requireUserId";
import { SaveAccountSchema } from "@chocosous/shared";
import { validateBody, validateParams, IdParamSchema } from "../../core/middlewares/validate";

const AccountRoutes = Router();

AccountRoutes.get("/", async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const accounts = await new AccountService().getAllForUser(userId);
    res.json(accounts);
});

AccountRoutes.get("/:id/detail", validateParams(IdParamSchema), async (req: Request, res: Response) => {
    const detail = await new AccountService().getDetail(Number(req.params.id));
    res.json(detail);
});

AccountRoutes.get("/:id/deletion-summary", validateParams(IdParamSchema), async (req: Request, res: Response) => {
    const summary = await new AccountService().getDeletionSummary(Number(req.params.id));
    res.json(summary);
});

AccountRoutes.post("/", validateBody(SaveAccountSchema), async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const account = await new AccountService().create(req.body, userId);
    res.status(201).json(account);
});

AccountRoutes.put("/:id", validateParams(IdParamSchema), validateBody(SaveAccountSchema), async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const account = await new AccountService().update(Number(req.params.id), req.body, userId);
    res.json(account);
});

AccountRoutes.delete("/:id", validateParams(IdParamSchema), async (req: Request, res: Response) => {
    await new AccountService().delete(Number(req.params.id));
    res.status(204).send();
});

export default AccountRoutes;
