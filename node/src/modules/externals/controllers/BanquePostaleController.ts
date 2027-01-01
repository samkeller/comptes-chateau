
import { BanquePostaleImportSchema, type BanquePostaleImportPayload } from "@chocosous/shared";
import { Router, type Request, type Response } from "express";
import BanquePostaleService from "../service/BanquePostaleService";
import { validateBody } from "../../core/middlewares/validate";
import requireUserId from "../../accounts/utils/requireUserId";
import AccountService from "../../accounts/services/AccountService";
import { forbidden } from "../../../utils/AppError";

const BanquePostaleRoutes = Router();

const banquePostaleService = new BanquePostaleService();

BanquePostaleRoutes.post("/import", validateBody(BanquePostaleImportSchema), async (req: Request, res: Response) => {
    const body: BanquePostaleImportPayload = req.body;
    const userId = requireUserId(req);

    const hasAccess = await new AccountService().hasAccess(body.accountId, userId);
    if (!hasAccess) {
        throw forbidden("ACCOUNT_ACCESS_DENIED", `Accès refusé au compte ${body.accountId}.`);
    }

    const result = await banquePostaleService.import(body);

    res.status(200).send(result);
});

export default BanquePostaleRoutes;