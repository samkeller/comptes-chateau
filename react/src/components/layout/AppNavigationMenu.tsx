import { Menu } from "primereact/menu";
import { MenuItem } from "primereact/menuitem";
import { Button } from "primereact/button";
import { useMemo, useRef } from "react";
import { generatePath, matchPath, useLocation, useMatches } from "react-router-dom";
import Account from "../../interfaces/Account";
import { classNames } from "primereact/utils";
import { routePaths } from "../../routes/routePaths";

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
    | "automatisations"
    | "settings"
    | "setup"
    | "stocks"
    | "kanban"
    | "notes"
    | "xp-leaderboard"
    | "seerr";

interface NavHandle {
    navKey?: NavKey;
}

/**
 * Page courante : fond et texte en couleur primaire.
 * `!` : les couleurs des liens de .p-menu sont injectées hors @layer.
 */
const ACTIVE_ITEM_CLASSNAME = "rounded-md bg-primary/15 [&_.p-menuitem-text]:text-primary! [&_.p-menuitem-icon]:text-primary!";

/** Coins arrondis au survol et au focus ; fond transparent pour le même rendu dans la colonne desktop et le tiroir mobile. */
const MENU_CLASSNAME = "border-0 bg-transparent! [&_.p-menuitem-content]:rounded-md";

export default function AppNavigationMenu({
    navigateTo,
    accounts,
    activeAccountId,
    onActiveAccountChange
}: AppNavigationMenuProps) {

    const matches = useMatches();
    const location = useLocation();
    const accountSwitchMenuRef = useRef<Menu>(null);

    const activeNavKey = [...matches]
        .reverse()
        .map((match) => (match.handle as NavHandle | undefined)?.navKey)
        .find((navKey): navKey is NavKey => Boolean(navKey));

    const routeAccountId = [...matches]
        .reverse()
        .map((match) => match.params.accountId)
        .find((value): value is string => typeof value === "string" && /^\d+$/.test(value));

    const resolvedAccountId = activeAccountId ?? (routeAccountId ? Number(routeAccountId) : null) ?? accounts[0]?.id ?? null;

    const accountPath = (path: string): string => resolvedAccountId
        ? generatePath(path, { accountId: String(resolvedAccountId) })
        : routePaths.home;
    const itemClassName = (navKey: NavKey) => (navKey === activeNavKey ? ACTIVE_ITEM_CLASSNAME : undefined);

    /**
     * Popup menu items for switching between accounts.
     */
    const accountsItems = useMemo<MenuItem[]>(() => {
        return accounts.map((account) => ({
            label: account.label,
            icon: account.id === resolvedAccountId ? "pi pi-check" : undefined,
            className: account.id === resolvedAccountId ? "bg-surface-200" : undefined,
            command: () => {
                onActiveAccountChange(account.id);

                const accountRouteMatch = matchPath("/:accountId/*", location.pathname);
                if (!accountRouteMatch?.params.accountId) {
                    return;
                }

                const suffix = accountRouteMatch.params["*"];
                navigateTo(suffix ? `/${account.id}/${suffix}` : `/${account.id}/dashboard`);
            }
        }));
    }, [accounts, resolvedAccountId, onActiveAccountChange, location.pathname, navigateTo]);

    const startItems: MenuItem[] = [
        {
            label: "Home",
            icon: "pi pi-home",
            className: itemClassName("home"),
            command: () => navigateTo("/")
        },
        {
            separator: true
        },
        {
            template: (_item, options) => (
                <div
                    className={classNames(options.className, 'w-full flex flex-col')}
                >
                    <div className="w-full flex items-center justify-between pl-4">
                        <div>
                            <span className="font-medium">{accounts.find(account => account.id === resolvedAccountId)?.label}</span>
                        </div>
                        <Button
                            icon="pi pi-arrow-right-arrow-left"
                            text
                            rounded
                            size="small"
                            type="button"
                            aria-label="Changer de compte"
                            tooltip="Changer de compte"
                            onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                accountSwitchMenuRef.current?.toggle(event);
                            }}
                        />
                    </div>
                    <div className="ml-4">
                        <Menu
                            className={`${MENU_CLASSNAME} border-l-2! rounded-none pl-1`}
                            model={[
                                {
                                    label: "Dashboard",
                                    icon: "pi pi-chart-line",
                                    className: itemClassName("account-dashboard"),
                                    command: () => navigateTo(accountPath(routePaths.account.dashboard)),
                                },
                                {
                                    label: "Opérations",
                                    icon: "pi pi-book",
                                    className: itemClassName("account-book"),
                                    command: () => navigateTo(accountPath(routePaths.account.accountBook)),
                                },
                                {
                                    label: "Vérifications",
                                    icon: "pi pi-check-square",
                                    className: itemClassName("account-checks"),
                                    command: () => navigateTo(accountPath(routePaths.account.accountChecks))
                                },
                                {
                                    label: "Budget",
                                    icon: "pi pi-calculator",
                                    className: itemClassName("account-budget"),
                                    command: () => navigateTo(accountPath(routePaths.account.budget))
                                },

                            ]}

                        />
                    </div>
                </div>
            ),
        },
        {
            label: "Configuration",
            icon: "pi pi-cog",
            className: itemClassName("setup"),
            command: () => navigateTo("/setup")
        },
        {
            label: "Automatisations",
            icon: "pi pi-android",
            className: itemClassName("automatisations"),
            command: () => navigateTo("/automatisations")
        }
    ];

    const endItems: MenuItem[] = [
        {
            label: "Seerr",
            icon: "pi pi-video",
            className: itemClassName("seerr"),
            command: () => navigateTo(routePaths.seerr)
        },
        {
            label: "Stocks",
            icon: "pi pi-box",
            className: itemClassName("stocks"),
            command: () => navigateTo("/stocks")
        },
        {
            label: "Notes",
            icon: "pi pi-file-edit",
            className: itemClassName("notes"),
            command: () => navigateTo(routePaths.notes)
        },
        {
            label: "Kanban",
            icon: "pi pi-th-large",
            className: itemClassName("kanban"),
            command: () => navigateTo("/kanban")
        },
        {
            label: "Leaderboard XP",
            icon: "pi pi-trophy",
            className: itemClassName("xp-leaderboard"),
            command: () => navigateTo(routePaths.xpLeaderboard)
        },
    ]

    return (
        <div className="flex flex-col h-full">
            {/* Popup */}
            <Menu ref={accountSwitchMenuRef} popup model={accountsItems} />
            {/* Menu */}
            <Menu model={startItems} className={`w-full ${MENU_CLASSNAME}`} />
            <div className="grow"></div>
            <Menu model={endItems} className={`w-full ${MENU_CLASSNAME}`} />
        </div>
    )

}
