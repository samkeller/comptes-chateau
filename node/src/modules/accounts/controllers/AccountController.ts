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
    const userId = requireUserId(req);
    const accountId = Number(req.params.id);
    const service = new AccountService();
    await service.requireMembership(accountId, userId);
    const detail = await service.getDetail(accountId);
    res.json(detail);
});

AccountRoutes.get("/:id/deletion-summary", validateParams(IdParamSchema), async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const accountId = Number(req.params.id);
    const service = new AccountService();
    await service.requireOwnership(accountId, userId);
    const summary = await service.getDeletionSummary(accountId);
    res.json(summary);
});

AccountRoutes.post("/", validateBody(SaveAccountSchema), async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const account = await new AccountService().create(req.body, userId);
    res.status(201).json(account);
});

AccountRoutes.put("/:id", validateParams(IdParamSchema), validateBody(SaveAccountSchema), async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const accountId = Number(req.params.id);
    const service = new AccountService();
    await service.requireOwnership(accountId, userId);
    const account = await service.update(accountId, req.body, userId);
    res.json(account);
});

AccountRoutes.delete("/:id", validateParams(IdParamSchema), async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const accountId = Number(req.params.id);
    const service = new AccountService();
    await service.requireOwnership(accountId, userId);
    await service.delete(accountId);
    res.status(204).send();
});

export default AccountRoutes;
