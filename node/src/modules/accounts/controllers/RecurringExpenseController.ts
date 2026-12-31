import { Router, Request, Response } from "express";
import RecurringExpenseService from "../services/RecurringExpenseService";
import { SaveRecurringExpenseSchema } from "@chocosous/shared";
import { IdParamSchema, validateBody, validateParams } from "../../core/middlewares/validate";
import { getAccountIdFromParams } from "../utils/accountParams";
import requireUserId from "../utils/requireUserId";

const RecurringExpenseRoutes = Router({ mergeParams: true });
const recurringExpenseService = new RecurringExpenseService();

RecurringExpenseRoutes.get('/', async (req: Request, res: Response) => {
    const accountId = getAccountIdFromParams(req.params);
    const expenses = await recurringExpenseService.getAllRecurringExpenses(accountId);
    res.json(expenses);
});

RecurringExpenseRoutes.get('/:id', validateParams(IdParamSchema) ,async (req: Request, res: Response) => {
    const accountId = getAccountIdFromParams(req.params);
    const id = Number(req.params.id);
    const expense = await recurringExpenseService.getById(accountId, id);
    res.json(expense);
});

RecurringExpenseRoutes.post('/save', validateBody(SaveRecurringExpenseSchema), async (req: Request, res: Response) => {
    const accountId = getAccountIdFromParams(req.params);
    const creatorId = requireUserId(req);
    const expense = await recurringExpenseService.save(req.body, accountId, creatorId);
    res.json(expense);
});

RecurringExpenseRoutes.post('/:id/skip', validateParams(IdParamSchema), async (req: Request, res: Response) => {
    const accountId = getAccountIdFromParams(req.params);
    const id = Number(req.params.id);
    const expense = await recurringExpenseService.skipNextOccurrence(accountId, id);
    res.json(expense);
});

export default RecurringExpenseRoutes
