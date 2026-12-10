import { useCallback } from "react";
import { generatePath, useNavigate } from "react-router-dom";
import { routePaths } from "@/routes/routePaths";
import LocalStorageUtils from "@/utils/LocalStorageUtils";

const localStorageUtils = new LocalStorageUtils();

const ACCOUNT_PAGES = {
    dashboard: routePaths.account.dashboard,
    accountChecks: routePaths.account.accountChecks,
} as const;

/** Ouvre une page d'un compte en le mémorisant comme compte actif (menu, pages suivantes). */
export function useNavigateToAccount() {
    const navigate = useNavigate();

    return useCallback((accountId: number, page: keyof typeof ACCOUNT_PAGES) => {
        localStorageUtils.setActiveAccountId(accountId);
        navigate(generatePath(ACCOUNT_PAGES[page], { accountId: String(accountId) }));
    }, [navigate]);
}
