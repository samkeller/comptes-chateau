import { useCallback, useEffect, useState } from "react";
import { InputSwitch } from "primereact/inputswitch";
import type { PushPreferencesDto } from "@chocosous/shared";
import { PUSH_PREFERENCE_DEFAULTS } from "@chocosous/shared";
import PushNotificationService from "@/services/PushService";

const pushService = new PushNotificationService();

interface PreferenceRow {
    key: keyof PushPreferencesDto;
    label: string;
}

const ROWS: PreferenceRow[] = [
    { key: "seerr_available", label: "Film / série disponible" },
    { key: "seerr_failed", label: "Échec de téléchargement" },
];

interface Props {
    visible: boolean;
}

export default function PushPreferencesPanel({ visible }: Props) {
    const [prefs, setPrefs] = useState<PushPreferencesDto>(PUSH_PREFERENCE_DEFAULTS);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        if (!visible) return;
        pushService.getPreferences().then((p) => { setPrefs(p); setLoaded(true); });
    }, [visible]);

    const toggle = useCallback(async (key: keyof PushPreferencesDto) => {
        const updated = { ...prefs, [key]: !prefs[key] };
        setPrefs(updated);
        const result = await pushService.updatePreferences({ [key]: updated[key] });
        setPrefs(result);
    }, [prefs]);

    if (!visible || !loaded) return null;

    return (
        <div className="flex flex-col gap-2 rounded-lg border border-surface-200 p-3 dark:border-surface-700">
            <span className="text-xs font-medium text-surface-500">Notifications push</span>
            {ROWS.map((row) => (
                <div key={row.key} className="flex items-center justify-between">
                    <span className="text-sm">{row.label}</span>
                    <InputSwitch checked={prefs[row.key]} onChange={() => toggle(row.key)} />
                </div>
            ))}
        </div>
    );
}
