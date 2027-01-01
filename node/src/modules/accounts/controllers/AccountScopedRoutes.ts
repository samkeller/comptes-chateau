import { Router } from "express";
import AccountLineRoutes from "./AccountLineController";
import PosteRoutes from "./PosteController";
import RecurringExpenseRoutes from "./RecurringExpenseController";
import DashboardRoutes from "./DashboardController";
import BudgetRoutes from "./BudgetController";
import AccountLineCategorizationRoutes from "../../automatisations/controllers/AccountLineCategorizationController";
import { AccountIdParamSchema, validateParams } from "../../core/middlewares/validate";
import { requireAccountAccess } from "../middlewares/requireAccountAccess";

const AccountScopedRoutes = Router({ mergeParams: true });

AccountScopedRoutes.use(validateParams(AccountIdParamSchema));
AccountScopedRoutes.use(requireAccountAccess);

AccountScopedRoutes.use("/operations", AccountLineRoutes);
AccountScopedRoutes.use("/postes", PosteRoutes);
AccountScopedRoutes.use("/recurring-expenses", RecurringExpenseRoutes);
AccountScopedRoutes.use("/dashboard", DashboardRoutes);
AccountScopedRoutes.use("/budget", BudgetRoutes);
AccountScopedRoutes.use("/categorization", AccountLineCategorizationRoutes);

export default AccountScopedRoutes;