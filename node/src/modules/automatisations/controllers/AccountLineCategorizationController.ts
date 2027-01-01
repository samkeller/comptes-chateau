import { Router, Request, Response } from "express";
import AccountLineCategorizationService from "../services/AccountLineCategorizationService";
import { SaveAccountLineRuleSchema, SearchAccountLineRulePatternSchema } from "@chocosous/shared";
import { validateBody, validateParams, IdParamSchema } from "../../core/middlewares/validate";
import requireUserId from "../../accounts/utils/requireUserId";

const AccountLineCategorizationRoutes = Router({ mergeParams: true });
const accountLineCategorizationService = new AccountLineCategorizationService();

AccountLineCategorizationRoutes.get('/', async (req: Request, res: Response) => {
    const accountId = Number(req.params.accountId);
    const rules = await accountLineCategorizationService.getAllByAccount(accountId);
    res.json(rules);
});

AccountLineCategorizationRoutes.post('/search', validateBody(SearchAccountLineRulePatternSchema), async (req: Request, res: Response) => {
    const accountId = Number(req.params.accountId);
    res.json(await accountLineCategorizationService.search(req.body.pattern, accountId));
});

AccountLineCategorizationRoutes.get('/unmapped', async (req: Request, res: Response) => {
    const accountId = Number(req.params.accountId);
    const unmapped = await accountLineCategorizationService.getUnmappedByAccount(accountId);
    res.json(unmapped);
});

AccountLineCategorizationRoutes.post('/', validateBody(SaveAccountLineRuleSchema), async (req: Request, res: Response) => {
    const connectedUserId = requireUserId(req);
    const accountId = Number(req.params.accountId);
    req.body.accountId = accountId;

    const created = await accountLineCategorizationService.create(req.body, connectedUserId);

    res.status(201).json(created);
});

AccountLineCategorizationRoutes.put('/:id', validateParams(IdParamSchema), validateBody(SaveAccountLineRuleSchema), async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const accountId = Number(req.params.accountId);
    req.body.accountId = accountId;

    res.status(201).json(await accountLineCategorizationService.updateById(id, req.body));
});

AccountLineCategorizationRoutes.delete('/:id', validateParams(IdParamSchema), async (req: Request, res: Response) => {
    await accountLineCategorizationService.delete(Number(req.params.id));
    res.status(204).send();
});

export default AccountLineCategorizationRoutes;
