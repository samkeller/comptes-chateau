import { useState } from "react";
import { AddButton, DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import { confirmDialog } from "primereact/confirmdialog";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { useGlobalToast } from "@/context/useGlobalToast";
import type StockLocation from "@/interfaces/stocks/StockLocation";
import StockLocationService from "@/services/stocks/StockLocationService";
import StockLocationDialog from "../molecules/StockLocationDialog";

const locationService = new StockLocationService();

interface StockLocationsDialogProps {
    locations: StockLocation[];
    confirmGroup: string;
    onClose: () => void;
    onChanged: () => void;
}

/** Gestion des lieux de stockage (ajout, renommage, suppression). */
export default function StockLocationsDialog({ locations, confirmGroup, onClose, onChanged }: StockLocationsDialogProps) {
    const showToast = useGlobalToast();
    const [editing, setEditing] = useState<StockLocation | "new" | null>(null);

    const submit = async ({ label }: { label: string }): Promise<void> => {
        if (editing === "new") {
            await locationService.createLocation({ label });
            showToast({ severity: "success", summary: "Lieu créé" });
        } else if (editing) {
            await locationService.updateLocation(editing.id, { label });
            showToast({ severity: "success", summary: "Lieu renommé" });
        }
        setEditing(null);
        onChanged();
    };

    const requestDelete = (location: StockLocation): void => {
        confirmDialog({
            ...DELETE_CONFIRMATION,
            group: confirmGroup,
            header: "Supprimer le lieu",
            message: `Supprimer le lieu « ${location.label} » ?`,
            accept: () => {
                locationService.deleteLocation(location.id)
                    .then(() => {
                        showToast({ severity: "success", summary: "Lieu supprimé" });
                        onChanged();
                    })
                    // Erreur (lieu non vide…) affichée par l'intercepteur.
                    .catch(() => undefined);
            },
        });
    };

    return (
        <AppDialog
            visible onHide={onClose}
            header="Lieux de stockage"
            size="sm"
            footer={
                <div className="mt-3 flex justify-end gap-2">
                    <AddButton showLabel label="Ajouter un lieu" onClick={() => setEditing("new")} />
                </div>
            }

        >
            {editing && (
                <StockLocationDialog visible location={editing === "new" ? null : editing}
                    onHide={() => setEditing(null)} onSubmit={submit} />
            )}
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {locations.map((location) => (
                    <li key={location.id} className="flex items-center gap-2 py-1">
                        <span className="flex-1 min-w-0 truncate">{location.label}</span>
                        <span className="text-sm text-muted-color">{
                            location.stockUnitCount > 0 ?
                                `${location.stockUnitCount} produits`
                                : "-"
                        }</span>
                        <EditButton label={`Renommer ${location.label}`} onClick={() => setEditing(location)} />
                        <DeleteButton label={`Supprimer ${location.label}`} onClick={() => requestDelete(location)} />
                    </li>
                ))}
                {locations.length === 0 && <li className="text-muted-color">Aucun lieu pour le moment.</li>}
            </ul>
            <div></div>
        </AppDialog>
    );
}
