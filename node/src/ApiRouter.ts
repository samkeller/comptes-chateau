import { Router } from "express";
import { requireAuthenticated } from "./modules/core/middlewares/requireAuthenticated";
import AccountRoutes from './modules/accounts/controllers/AccountController';
import AccountScopedRoutes from './modules/accounts/controllers/AccountScopedRoutes';
import NatureRoutes from './modules/accounts/controllers/NatureController'
import KanbanRoutes from './modules/kanban/routes/KanbanRoutes'
import StockRoutes from './modules/stocks/routes/StockRoutes'
import UserRoutes from "./modules/core/controllers/UserController";
import UserXpRoutes from "./modules/core/controllers/UserXpController";
import JobRoutes from "./modules/core/controllers/JobController";
import AccountLineCategorizationRoutes from "./modules/automatisations/controllers/AccountLineCategorizationController";
import EventStreamRoutes from "./modules/core/controllers/EventStreamController";
import BanquePostaleRoutes from "./modules/externals/controllers/BanquePostaleController";
import NoteRoutes from "./modules/notes/controllers/NoteController";
import NotificationRoutes from "./modules/notifications/controllers/NotificationController";
import PushRoutes from "./modules/push/controllers/PushController";
import SeerrRoutes from "./modules/seerr/controllers/SeerrController";

const ApiRouter = Router()

// Appliquer le middleware de sécurité pour TOUTES les routes du router
ApiRouter.use(requireAuthenticated);

ApiRouter.use('/accounts', AccountRoutes)
ApiRouter.use('/accounts/:accountId', AccountScopedRoutes)

ApiRouter.use('/nature', NatureRoutes)
ApiRouter.use('/kanban', KanbanRoutes)
ApiRouter.use('/notes', NoteRoutes)
ApiRouter.use('/notifications', NotificationRoutes)
ApiRouter.use('/stocks', StockRoutes)
ApiRouter.use('/users', UserRoutes)
ApiRouter.use('/users/xp', UserXpRoutes);
ApiRouter.use('/jobs', JobRoutes)
ApiRouter.use('/categorization', AccountLineCategorizationRoutes)
ApiRouter.use('/events', EventStreamRoutes)
ApiRouter.use('/externals/banque-postale', BanquePostaleRoutes);
ApiRouter.use('/push', PushRoutes);
ApiRouter.use('/seerr', SeerrRoutes);

export default ApiRouter