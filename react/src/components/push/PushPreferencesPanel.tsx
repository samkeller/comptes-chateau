import { useCallback, useEffect, useState } from "react";
import { InputSwitch } from "primereact/inputswitch";
import type { PushPreferencesDto } from "@chocosous/shared";
import { PUSH_PREFERENCE_DEFAULTS } from "@chocosous/shared";
import PushNotificationService from "@/services/PushService";

const pushService = new PushNotificationService();

interface PreferenceRow {
    key: keyof PushPreferencesDto;
    label: string;
    group: string;
}

const ROWS: PreferenceRow[] = [
    { key: "seerr_available", label: "Film / série disponible", group: "Seerr" },
    { key: "seerr_failed", label: "Échec de téléchargement", group: "Seerr" },
];

interface Props {
    disabled?: boolean;
}

export default function PushPreferencesPanel({ disabled }: Props) {
    const [prefs, setPrefs] = useState<PushPreferencesDto>(PUSH_PREFERENCE_DEFAULTS);

    useEffect(() => {
        if (disabled) return;
        pushService.getPreferences().then(setPrefs).catch(() => {});
    }, [disabled]);

    const toggle = useCallback(async (key: keyof PushPreferencesDto) => {
        const previous = prefs;
        const updated = { ...prefs, [key]: !prefs[key] };
        setPrefs(updated);
        try {
            const result = await pushService.updatePreferences({ [key]: updated[key] });
            setPrefs(result);
        } catch {
            setPrefs(previous);
        }
    }, [prefs]);

    const groups = [...new Set(ROWS.map((r) => r.group))];

    return (
        <div className="flex flex-col gap-4">
            {groups.map((group) => (
                <div key={group} className="flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-color">{group}</span>
                    {ROWS.filter((r) => r.group === group).map((row) => (
                        <div key={row.key} className="flex items-center justify-between py-1">
                            <span className={`text-sm ${disabled ? "opacity-50" : ""}`}>{row.label}</span>
                            <InputSwitch
                                checked={prefs[row.key]}
                                onChange={() => toggle(row.key)}
                                disabled={disabled}
                            />
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}
