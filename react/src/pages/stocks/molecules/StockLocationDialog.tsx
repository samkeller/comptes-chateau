import { useState } from "react";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { CancelButton, ConfirmButton } from "@/components/atoms/actions/ActionButtons";
import { FloatLabel } from "primereact/floatlabel";
import { InputText } from "primereact/inputtext";
import StockLocation from "@/interfaces/stocks/StockLocation";
import RequiredMark from "@/components/atoms/form/RequiredMark";

interface StockLocationDialogProps {
    visible: boolean;
    location?: StockLocation | null;
    onHide: () => void;
    onSubmit: (payload: { label: string }) => Promise<void>;
}

export default function StockLocationDialog({
    visible,
    location,
    onHide,
    onSubmit,
}: StockLocationDialogProps) {
    const [label, setLabel] = useState(() => location?.label ?? "");
    const [saving, setSaving] = useState(false);
    const isFormValid = label.trim().length > 0;

    const handleSubmit = async () => {
        if (!isFormValid) {
            return;
        }

        setSaving(true);
        try {
            await onSubmit({ label });
        } catch {
            // Erreur affichée par l'intercepteur ; le dialog reste ouvert.
        } finally {
            setSaving(false);
        }
    };

    return (
        <AppDialog
            visible={visible}
            header={location ? "Modifier un lieu" : "Ajouter un lieu"}
            onHide={onHide}
            size="sm"
            footer={(
                <div>
                    <CancelButton showLabel onClick={onHide} />
                    <ConfirmButton showLabel label={location ? "Enregistrer" : "Ajouter"} onClick={() => void handleSubmit()} loading={saving} disabled={!isFormValid} />
                </div>
            )}
        >
            <div className="pt-6">
                <FloatLabel>
                    <InputText
                        id="stock-location-label"
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        className="w-full"
                        autoFocus
                    />
                    <label htmlFor="stock-location-label">Nom du lieu<RequiredMark /></label>
                </FloatLabel>
            </div>
        </AppDialog>
    );
}
