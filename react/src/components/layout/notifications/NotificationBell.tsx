import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "primereact/button";
import { OverlayPanel } from "primereact/overlaypanel";
import { ProgressSpinner } from "primereact/progressspinner";
import { useNavigate } from "react-router-dom";
import type { NotificationDto, NotificationTarget } from "@chocosous/shared";
import LocalStorageUtils from "@/utils/LocalStorageUtils";
import { useConnectedUser } from "@/context/useConnectedUser";
import { areNotificationsFresh, dismissNotification, loadNotifications, markNotificationsSeen, useNotifications } from "./notificationStore";
import NotificationItem from "./NotificationItem";
import { notificationTargetPath } from "./notificationTargetPath";
import { TabPanel, TabPanelHeaderTemplateOptions, TabView } from "primereact/tabview";
import { Badge } from "primereact/badge";
import { ScrollPanel } from "primereact/scrollpanel";

/** Durée de l'animation de sortie d'une notification ignorée (cf. `duration-300` de NotificationItem). */
const DISMISS_ANIMATION_MS = 300;

function wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function isUnseen(notification: NotificationDto): boolean {
    return !notification.seen && !notification.dismissed;
}

interface NotificationBellProps {
    buttonClassName?: string;
}

/** Cloche de l'en-tête : badge du nombre de notifications pas encore vues, panneau avec actives puis ignorées. */
export default function NotificationBell({ buttonClassName }: NotificationBellProps) {
    const navigate = useNavigate();
    const panelRef = useRef<OverlayPanel>(null);
    const { connectedUser } = useConnectedUser();
    const userId = connectedUser?.id ?? 0;
    const notifications = useNotifications(userId);
    const [loading, setLoading] = useState<boolean>(() => !areNotificationsFresh(userId));

    /** Découvertes pendant cette ouverture du panneau : mises en évidence jusqu'à leur survol ou sa fermeture. */
    const [newKeys, setNewKeys] = useState<ReadonlySet<string>>(new Set());
    /** Ouverture en cours, `null` si le panneau est fermé ou démonté. */
    const openingRef = useRef<symbol | null>(null);

    const load = useCallback(
        (): Promise<NotificationDto[]> => loadNotifications(userId).finally(() => setLoading(false)),
        [userId]
    );

    /** Le panneau affiche toutes les notifications actives : elles sont vues dès qu'elles y apparaissent. */
    const openPanel = async (): Promise<void> => {
        const opening = Symbol("ouverture du panneau");
        openingRef.current = opening;

        const unseenKeys = (await load()).filter(isUnseen).map((notification) => notification.key);
        // Refermé pendant le chargement : rien n'a été vu.
        if (openingRef.current !== opening || unseenKeys.length === 0) return;

        setNewKeys(new Set(unseenKeys));
        await markNotificationsSeen(userId, unseenKeys);
    };

    /** Purement visuel : le serveur les a enregistrées comme vues dès l'ouverture du panneau. */
    const markAsRead = (key: string): void => {
        setNewKeys((previous) => new Set([...previous].filter((newKey) => newKey !== key)));
    };

    const onPanelHide = (): void => {
        openingRef.current = null;
        setNewKeys(new Set());
    };

    useEffect(() => {
        if (!areNotificationsFresh(userId)) void load();
    }, [load, userId]);

    useEffect(() => () => {
        openingRef.current = null;
    }, []);

    const active = notifications.filter((notification) => !notification.dismissed);
    const dismissed = notifications.filter((notification) => notification.dismissed);
    const unseenCount = notifications.filter(isUnseen).length;

    /** Rejette si l'appel échoue : la notification reste alors active. */
    const dismiss = (key: string): Promise<void> => {
        return dismissNotification(userId, key, wait(DISMISS_ANIMATION_MS));
    };

    const open = (target: NotificationTarget) => {
        if ("accountId" in target) {
            new LocalStorageUtils().setActiveAccountId(target.accountId);
        }
        panelRef.current?.hide();
        navigate(notificationTargetPath(target));
    };

    const renderItem = (notification: NotificationDto) => (
        <NotificationItem
            key={notification.key}
            notification={notification}
            isNew={newKeys.has(notification.key)}
            onRead={() => markAsRead(notification.key)}
            onOpen={notification.target ? () => open(notification.target!) : undefined}
            onDismiss={() => dismiss(notification.key)}
        />
    );

    const panelHeaderTemplate = (options: TabPanelHeaderTemplateOptions, label: string, count?: number) => {
        return (
            <div
                className={`flex align-items-center gap-2 p-3 ${options.selected ? 'border-b' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={options.onClick}
            >
                <span className="font-bold white-space-nowrap">{label}
                    {
                        count !== undefined && (
                            <Badge value={count} className="ml-2" />
                        )
                    }
                </span>
            </div>
        );
    }

    return (
        <>
            <div className="relative">
                <Button
                    icon="pi pi-bell"
                    className={buttonClassName}
                    text
                    rounded
                    aria-label={unseenCount > 0 ? `Notifications (${unseenCount} non vue${unseenCount > 1 ? "s" : ""})` : "Notifications"}
                    tooltip="Notifications"
                    tooltipOptions={{ position: "bottom" }}
                    onClick={(event) => panelRef.current?.toggle(event)}
                />
                {unseenCount > 0 && (
                    <Badge value={unseenCount} className="absolute top-0 right-0 text-xs min-w-4 w-4 h-4" severity="danger" />
                )}
            </div>
            <OverlayPanel
                ref={panelRef}
                // Erreur affichée par l'intercepteur ; le badge reste alors inchangé.
                onShow={() => void openPanel().catch(() => undefined)}
                onHide={onPanelHide}
                className="w-[24rem] max-w-[calc(100vw-1rem)]"
            >
                {loading && notifications.length === 0 ? (
                    <div className="flex justify-center py-6">
                        <ProgressSpinner style={{ width: "2rem", height: "2rem" }} />
                    </div>
                ) : (
                    <TabView
                        pt={{
                            nav: { className: "border-0" },
                            panelContainer: { className: "p-1" }
                        }}
                    >
                        <TabPanel
                            header="Actives"
                            headerTemplate={(options) =>
                                panelHeaderTemplate(options, "Actives", active.length)
                            }
                        >
                            <ScrollPanel style={{ width: "100%", height: "400px" }}>
                                {active.length === 0 ? (
                                    <div className="flex flex-col items-center gap-2 py-6">
                                        <i className="pi pi-check-circle text-3xl text-success" />
                                        <span className="text-surface-500">Rien à signaler !</span>
                                    </div>
                                ) : (
                                    <ul className="m-0 flex list-none flex-col gap-1 p-0">
                                        {active.map(renderItem)}
                                    </ul>
                                )}
                            </ScrollPanel>
                        </TabPanel>

                        <TabPanel
                            header="Ignorées"
                            headerTemplate={(options) =>
                                panelHeaderTemplate(options, "Ignorées")
                            }
                        >
                            <ScrollPanel style={{ width: "100%", height: "400px" }}>
                                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                                    {dismissed.map(renderItem)}
                                </ul>
                            </ScrollPanel>
                        </TabPanel>
                    </TabView>
                )}
            </OverlayPanel>
        </>
    );
}
