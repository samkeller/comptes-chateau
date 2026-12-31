import { useCallback, useEffect, useState } from "react";
import { SelectButton } from "primereact/selectbutton";
import { ProgressSpinner } from "primereact/progressspinner";
import { Card } from "primereact/card";
import type { SeerrRequestDto, SeerrStatus } from "@chocosous/shared";
import { PageTemplate } from "../PageTemplate";
import SeerrService from "@/services/SeerrService";
import PushPreferencesPanel from "./atoms/PushPreferencesPanel";
import PushToggleButton from "./atoms/PushToggleButton";
import SeerrRequestCard from "./atoms/SeerrRequestCard";

const seerrService = new SeerrService();

interface StatusFilter {
    label: string;
    value: SeerrStatus | null;
}

const STATUS_FILTERS: StatusFilter[] = [
    { label: "Tous", value: null },
    { label: "En cours", value: "processing" },
    { label: "Disponible", value: "available" },
    { label: "Échoué", value: "failed" },
];

function formatLastUpdate(requests: SeerrRequestDto[]): string | null {
    if (requests.length === 0) return null;
    const latest = requests.reduce((a, b) => (a.updatedAt > b.updatedAt ? a : b));
    const date = new Date(latest.updatedAt);
    return `Dernière mise à jour : ${date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
}

export default function SeerrPage() {
    const [requests, setRequests] = useState<SeerrRequestDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<SeerrStatus | null>(null);
    const [pushSubscribed, setPushSubscribed] = useState(false);

    const load = useCallback(() => {
        setLoading(true);
        seerrService.getRequests()
            .then(setRequests)
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => { load(); }, [load]);

    const filtered = statusFilter
        ? requests.filter((r) => r.status === statusFilter)
        : requests;

    const lastUpdate = formatLastUpdate(requests);

    return (
        <PageTemplate pageTitle="Seerr">
            <div className="flex flex-col gap-4 pb-20 md:pb-0">
                <Card
                    title={
                        <div className="flex items-center justify-between">
                            <h2 className="m-0 text-xl font-semibold">Films & Séries</h2>
                            <PushToggleButton onSubscribedChange={setPushSubscribed} />
                        </div>
                    }
                >
                    <div className="flex flex-col gap-3">
                        <PushPreferencesPanel visible={pushSubscribed} />
                        <SelectButton
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.value)}
                            options={STATUS_FILTERS}
                            optionLabel="label"
                            optionValue="value"
                            allowEmpty={false}
                        />

                        {loading && requests.length === 0 ? (
                            <div className="flex justify-center py-8">
                                <ProgressSpinner style={{ width: "2rem", height: "2rem" }} />
                            </div>
                        ) : filtered.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 py-8 text-surface-500">
                                <i className="pi pi-video text-3xl" />
                                <span>
                                    {statusFilter
                                        ? "Aucune demande avec ce statut"
                                        : "Aucune demande pour l'instant. Ouvre Seerr pour demander un film ou une série."}
                                </span>
                            </div>
                        ) : (
                            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                                {filtered.map((request) => (
                                    <li key={request.id}>
                                        <SeerrRequestCard request={request} />
                                    </li>
                                ))}
                            </ul>
                        )}

                        {lastUpdate && (
                            <p className="m-0 text-center text-xs text-surface-400">{lastUpdate}</p>
                        )}
                    </div>
                </Card>
            </div>
        </PageTemplate>
    );
}
