import { NextFunction, Request, Response } from "express";
import { getAccountIdFromParams } from "../utils/accountParams";
import { forbidden, notFound, unauthorized } from "../../../utils/AppError";
import { AppDataSource } from "../../../db/dataSource";
import { AccountUser } from "../entities/AccountUser";

export async function requireAccountAccess(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const userId = req.session?.userId;
    if (typeof userId !== "number") {
        throw unauthorized("UNAUTHORIZED", "Non authentifié");
    }

    const accountId = getAccountIdFromParams(req.params);

    const membership = await AppDataSource.manager.getRepository(AccountUser).findOne({
        where: { accountId, userId },
    });

    if (!membership) {
        const accountExists = await AppDataSource.manager
            .getRepository("Account")
            .exists({ where: { id: accountId } });

        if (!accountExists) {
            throw notFound("ACCOUNT_NOT_FOUND", `Compte introuvable (${accountId}).`);
        }

        throw forbidden("ACCOUNT_ACCESS_DENIED", `Accès refusé au compte ${accountId}.`);
    }

    next();
}
