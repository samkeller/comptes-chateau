import {
  createBrowserRouter,
  Navigate,
} from "react-router-dom";
import AccountBook from "../pages/accountBook/AccountBook";
import AuthPage from "../pages/AuthPage";
import NotFoundPage from "../pages/NotFoundPage";
import Budget from "../pages/budget/Budget";
import Index from "../pages/index/Index";
import Setup from "../pages/setup/Setup";
import AccountChecks from "../pages/accountChecks/AccountChecks";
import KanbanPage from "../pages/kanban/KanbanPage";
import AccountDashboard from "../pages/accountDashboard/AccountDashboard";
import AccountScopedOutlet from "./AccountScopedOutlet";
import AccountLineCategorization from "@/pages/accountAutomatisations/accountLineCategorization/AccountLineCategorization";
import PosteSetupPage from "@/pages/setup/PosteSetupPage";
import AddAccountLineDialog from "@/pages/accountBook/AddAccountLineDialog";
import BudgetOverview from "@/pages/budget/budgetOverview/BudgetOverview";
import RecurringExpenses from "@/pages/budget/recurringExpenses/RecurringExpenses";
import AddRecurringExpenseDialog from "@/pages/budget/recurringExpenses/AddRecurringExpenseDialog";
import BudgetItemsTable from "@/pages/budget/BudgetItemsTable";
import BudgetItemDialog from "@/pages/budget/BudgetItemDialog";
import ProtectedLayout from "./ProtectedLayout";
import { routePaths } from "./routePaths";
import StocksPage from "@/pages/stocks/StocksPage";
import NotesPage from "@/pages/notes/NotesPage";
import XpLeaderboardPage from "@/pages/xpLeaderboard/XpLeaderboardPage";
import SeerrPage from "@/pages/seerr/SeerrPage";
import UserSettingsPage from "@/pages/settings/UserSettingsPage";

const router = createBrowserRouter([
  {
    element: <ProtectedLayout />,
    children: [
      {
        path: routePaths.home,
        element: <Index />,
        handle: { navKey: "home" },
      },
      {
        path: routePaths.account.root,
        element: <AccountScopedOutlet />,
        children: [
          {
            index: true,
            element: <Navigate to="dashboard" replace />,
          },
          {
            path: "dashboard",
            element: <AccountDashboard />,
            handle: { navKey: "account-dashboard" },
          },
          {
            path: "accountBook",
            element: <AccountBook />,
            handle: { navKey: "account-book" },
            children: [
              {
                path: ":accountLineId",
                element: <AddAccountLineDialog />,
              }
            ]
          },
          {
            path: "accountChecks",
            element: <AccountChecks />,
            handle: { navKey: "account-checks" },
          },
          {
            path: "budget",
            element: <Budget />,
            handle: { navKey: "account-budget" },
            children: [
              {
                index: true,
                element: <Navigate to="overview" replace />,
              },
              {
                path: "overview",
                element: <BudgetOverview />,
              },
              {
                path: "recurringExpenses",
                element: <RecurringExpenses />,
                children: [
                  {
                    path: ":expenseId",
                    element: <AddRecurringExpenseDialog />,
                  }
                ]
              },
              {
                path: "budgetLines",
                element: <BudgetItemsTable />,
                children: [
                  {
                    path: ":budgetItemId",
                    element: <BudgetItemDialog />,
                  }
                ]
              },
            ]
          },
          {
            path: "postes",
            element: <PosteSetupPage />,
            handle: { navKey: "account-postes" },
          },
          {
            path: "automatisations",
            element: <AccountLineCategorization />,
            handle: { navKey: "account-automatisations" },
          },
        ]
      },
      {
        path: routePaths.settings,
        element: <UserSettingsPage />,
        handle: { navKey: "settings" },
      },
      {
        path: routePaths.setup,
        element: <Setup />,
        handle: { navKey: "setup" },
      },
      {
        path: routePaths.stocks.index,
        element: <StocksPage />,
        handle: { navKey: "stocks" },
      },
      {
        path: `${routePaths.stocks.index}/*`,
        element: <Navigate to={routePaths.stocks.index} replace />,
      },
      {
        path: routePaths.kanban,
        element: <KanbanPage />,
        handle: { navKey: "kanban" },
      },
      {
        path: routePaths.notes,
        element: <NotesPage />,
        handle: { navKey: "notes" },
      },
      {
        path: routePaths.xpLeaderboard,
        element: <XpLeaderboardPage />,
        handle: { navKey: "xpLeaderboard" },
      },
      {
        path: routePaths.seerr,
        element: <SeerrPage />,
        handle: { navKey: "seerr" },
      },
      {
        path: "*",
        element: <NotFoundPage />,
      }
    ]
  },
  {
    path: routePaths.auth,
    element: <AuthPage />,
  },
  {
    path: "*",
    element: <NotFoundPage />,
  }
]);

export default router
