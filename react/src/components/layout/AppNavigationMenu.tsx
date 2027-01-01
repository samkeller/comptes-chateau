import { Menu } from "primereact/menu";
import { useState } from "react";
import { generatePath, matchPath, useLocation, useMatches } from "react-router-dom";
import Account from "../../interfaces/Account";
import { routePaths } from "../../routes/routePaths";
import { useScreen } from "../../hooks/useScreen";

interface AppNavigationMenuProps {
    navigateTo: (path: string) => void;
    accounts: Account[];
    activeAccountId: number | null;
    onActiveAccountChange: (accountId: number) => void;
}

type NavKey =
    | "home"
    | "account-dashboard"
    | "account-book"
    | "account-checks"
    | "account-budget"
    | "account-postes"
    | "account-automatisations"
    | "setup"
    | "stocks"
    | "kanban"
    | "notes"
    | "xp-leaderboard"
    | "seerr";

interface NavHandle {
    navKey?: NavKey;
}

const TOOLS_NAV_KEYS: NavKey[] = ["kanban", "notes", "stocks", "seerr", "xp-leaderboard"];

const ACTIVE_ITEM_CLASSNAME = "rounded-md bg-primary/15 [&_.p-menuitem-text]:text-primary! [&_.p-menuitem-icon]:text-primary!";
const MENU_CLASSNAME = "border-0 bg-transparent! [&_.p-menuitem-content]:rounded-md";

const TOOLS_STORAGE_KEY = "cc.nav.toolsExpanded";

function getStoredToolsExpanded(fallback: boolean): boolean {
    try {
        const stored = localStorage.getItem(TOOLS_STORAGE_KEY);
        return stored === null ? fallback : stored === "true";
    } catch {
        return fallback;
    }
}

export default function AppNavigationMenu({
    navigateTo,
    accounts,
    activeAccountId,
    onActiveAccountChange
}: AppNavigationMenuProps) {

    const matches = useMatches();
    const location = useLocation();
    const { isMobile } = useScreen();

    const activeNavKey = [...matches]
        .reverse()
        .map((match) => (match.handle as NavHandle | undefined)?.navKey)
        .find((navKey): navKey is NavKey => Boolean(navKey));

    const routeAccountId = [...matches]
        .reverse()
        .map((match) => match.params.accountId)
        .find((value): value is string => typeof value === "string" && /^\d+$/.test(value));

    const resolvedAccountId = activeAccountId ?? (routeAccountId ? Number(routeAccountId) : null) ?? accounts[0]?.id ?? null;

    const [expandedAccountId, setExpandedAccountId] = useState<number | null>(resolvedAccountId);

    const toolsHasActiveItem = activeNavKey != null && TOOLS_NAV_KEYS.includes(activeNavKey);
    const [toolsExpanded, setToolsExpanded] = useState(() =>
        toolsHasActiveItem || getStoredToolsExpanded(!isMobile)
    );

    const toggleTools = () => {
        const next = !toolsExpanded;
        setToolsExpanded(next);
        try { localStorage.setItem(TOOLS_STORAGE_KEY, String(next)); } catch { /* */ }
    };

    const itemClassName = (navKey: NavKey) => (navKey === activeNavKey ? ACTIVE_ITEM_CLASSNAME : undefined);

    const buildAccountPath = (accountId: number, path: string): string =>
        generatePath(path, { accountId: String(accountId) });

    const handleAccountHeaderClick = (account: Account) => {
        if (expandedAccountId === account.id) return;

        setExpandedAccountId(account.id);
        onActiveAccountChange(account.id);

        const accountRouteMatch = matchPath("/:accountId/*", location.pathname);
        if (accountRouteMatch?.params.accountId && /^\d+$/.test(accountRouteMatch.params.accountId)) {
            const suffix = accountRouteMatch.params["*"];
            navigateTo(suffix ? `/${account.id}/${suffix}` : `/${account.id}/dashboard`);
        } else {
            navigateTo(`/${account.id}/dashboard`);
        }
    };

    const singleAccount = accounts.length <= 1;

    const accountScopedItems = (accountId: number) => [
        {
            label: "Dashboard",
            icon: "pi pi-chart-line",
            className: itemClassName("account-dashboard"),
            command: () => navigateTo(buildAccountPath(accountId, routePaths.account.dashboard)),
        },
        {
            label: "Opérations",
            icon: "pi pi-book",
            className: itemClassName("account-book"),
            command: () => navigateTo(buildAccountPath(accountId, routePaths.account.accountBook)),
        },
        {
            label: "Vérifications",
            icon: "pi pi-check-square",
            className: itemClassName("account-checks"),
            command: () => navigateTo(buildAccountPath(accountId, routePaths.account.accountChecks)),
        },
        {
            label: "Budget",
            icon: "pi pi-calculator",
            className: itemClassName("account-budget"),
            command: () => navigateTo(buildAccountPath(accountId, routePaths.account.budget)),
        },
        {
            label: "Postes",
            icon: "pi pi-tags",
            className: itemClassName("account-postes"),
            command: () => navigateTo(buildAccountPath(accountId, routePaths.account.postes)),
        },
        {
            label: "Automatisations",
            icon: "pi pi-android",
            className: itemClassName("account-automatisations"),
            command: () => navigateTo(buildAccountPath(accountId, routePaths.account.automatisations)),
        },
    ];

    const toolsItems = [
        {
            label: "Kanban",
            icon: "pi pi-th-large",
            className: itemClassName("kanban"),
            command: () => navigateTo("/kanban"),
        },
        {
            label: "Notes",
            icon: "pi pi-file-edit",
            className: itemClassName("notes"),
            command: () => navigateTo(routePaths.notes),
        },
        {
            label: "Stocks",
            icon: "pi pi-box",
            className: itemClassName("stocks"),
            command: () => navigateTo("/stocks"),
        },
        {
            label: "Seerr",
            icon: "pi pi-video",
            className: itemClassName("seerr"),
            command: () => navigateTo(routePaths.seerr),
        },
        {
            label: "Leaderboard XP",
            icon: "pi pi-trophy",
            className: itemClassName("xp-leaderboard"),
            command: () => navigateTo(routePaths.xpLeaderboard),
        },
    ];

    return (
        <div className="flex flex-col h-full">
            {/* Home */}
            <Menu
                model={[{
                    label: "Home",
                    icon: "pi pi-home",
                    className: itemClassName("home"),
                    command: () => navigateTo("/"),
                }]}
                className={`w-full ${MENU_CLASSNAME}`}
            />

            {/* Comptes (cœur métier, toujours visible) */}
            <nav className="flex flex-col gap-0.5 mt-1">
                {accounts.map((account) => {
                    const isExpanded = singleAccount || expandedAccountId === account.id;
                    const isActive = resolvedAccountId === account.id;

                    return (
                        <div key={account.id}>
                            <button
                                type="button"
                                onClick={() => handleAccountHeaderClick(account)}
                                className={`
                                    flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm
                                    transition-colors cursor-pointer
                                    ${isActive
                                        ? "font-semibold text-primary bg-primary/5"
                                        : "font-medium text-muted-color hover:bg-emphasis hover:text-color"
                                    }
                                `}
                            >
                                {!singleAccount && (
                                    <i className={`pi ${isExpanded ? "pi-chevron-down" : "pi-chevron-right"} text-xs`} />
                                )}
                                <span className="truncate">{account.label}</span>
                            </button>

                            {isExpanded && (
                                <div className="ml-4">
                                    <Menu
                                        className={`${MENU_CLASSNAME} border-l-2! rounded-none pl-1`}
                                        model={accountScopedItems(account.id)}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}
            </nav>

            {/* Outils (section collapsible) */}
            <div className="mt-2 border-t border-surface pt-2">
                <button
                    type="button"
                    onClick={toggleTools}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left cursor-pointer
                               text-xs font-semibold uppercase tracking-wider text-muted-color
                               hover:text-color transition-colors"
                >
                    <i className={`pi ${toolsExpanded ? "pi-chevron-down" : "pi-chevron-right"} text-[0.6rem]`} />
                    Outils
                </button>
                {toolsExpanded && (
                    <Menu model={toolsItems} className={`w-full ${MENU_CLASSNAME}`} />
                )}
            </div>

            <div className="grow" />

            {/* Admin/Config (ancré en bas, convention settings-at-bottom) */}
            <div className="border-t border-surface pt-1">
                <Menu
                    model={[
                        {
                            label: "Configuration",
                            icon: "pi pi-cog",
                            className: itemClassName("setup"),
                            command: () => navigateTo("/setup"),
                        },
                    ]}
                    className={`w-full ${MENU_CLASSNAME}`}
                />
            </div>
        </div>
    );
}
