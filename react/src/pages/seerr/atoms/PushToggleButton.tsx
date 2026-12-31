import { useCallback, useEffect, useState } from "react";
import { Button } from "primereact/button";
import PushNotificationService from "@/services/PushService";

const pushService = new PushNotificationService();

type PushState = "loading" | "subscribed" | "unsubscribed" | "unsupported" | "denied";

interface Props {
    onSubscribedChange?: (subscribed: boolean) => void;
}

export default function PushToggleButton({ onSubscribedChange }: Props) {
    const [state, setState] = useState<PushState>("loading");

    const updateState = useCallback((s: PushState) => {
        setState(s);
        onSubscribedChange?.(s === "subscribed");
    }, [onSubscribedChange]);

    useEffect(() => {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
            updateState("unsupported");
            return;
        }
        if (Notification.permission === "denied") {
            updateState("denied");
            return;
        }
        pushService.getStatus()
            .then((s) => updateState(s.subscribed ? "subscribed" : "unsubscribed"))
            .catch(() => updateState("unsubscribed"));
    }, [updateState]);

    const toggle = useCallback(async () => {
        setState("loading");
        try {
            if (state === "subscribed") {
                await pushService.unsubscribe();
                updateState("unsubscribed");
            } else {
                await pushService.subscribe();
                updateState("subscribed");
            }
        } catch {
            updateState(Notification.permission === "denied" ? "denied" : "unsubscribed");
        }
    }, [state, updateState]);

    if (state === "unsupported") return null;

    const icon = state === "subscribed" ? "pi pi-bell" : "pi pi-bell-slash";
    const tooltip = state === "denied"
        ? "Notifications bloquées dans les paramètres du navigateur"
        : state === "subscribed"
            ? "Désactiver les notifications push"
            : "Activer les notifications push";

    return (
        <Button
            icon={icon}
            rounded
            text
            severity={state === "subscribed" ? "info" : "secondary"}
            tooltip={tooltip}
            tooltipOptions={{ position: "left" }}
            loading={state === "loading"}
            disabled={state === "denied"}
            onClick={toggle}
        />
    );
}
