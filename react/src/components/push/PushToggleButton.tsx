import { useCallback, useEffect, useState } from "react";
import { InputSwitch } from "primereact/inputswitch";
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
        navigator.serviceWorker.getRegistration()
            .then((reg) => {
                if (!reg) return updateState("unsubscribed");
                return pushService.getStatus()
                    .then((s) => updateState(s.subscribed ? "subscribed" : "unsubscribed"));
            })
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

    return (
        <InputSwitch
            checked={state === "subscribed"}
            onChange={toggle}
            disabled={state === "loading" || state === "denied"}
            tooltip={state === "denied" ? "Notifications bloquées dans les paramètres du navigateur" : undefined}
        />
    );
}
