import { DeleteButton } from "@/components/atoms/actions/ActionButtons";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import { confirmDialog } from "primereact/confirmdialog";
import { showGlobalToast } from "@/services/GlobalToast";
import StockUnitsService from "@/services/stocks/StockUnitsService";

interface DeleteStockUnitButtonProps {
    itemLabel: string;
    unitId: number;
    afterDeleteUnit?: () => void;
}

const stockUnitsService = new StockUnitsService();

/** Retire un exemplaire saisi par erreur (mouvement `DELETE`, pas une consommation). */
export default function DeleteStockUnitButton({ itemLabel, unitId, afterDeleteUnit }: DeleteStockUnitButtonProps) {

    function requestDeleteUnit(): void {
        confirmDialog({
            header: "Supprimer un exemplaire",
            message: `Supprimer un exemplaire de « ${itemLabel} » saisi par erreur ? Pour un produit consommé, utilise plutôt « Prendre ».`,
            ...DELETE_CONFIRMATION,
            accept: () => {
                stockUnitsService.delete(unitId)
                    .then(() => {
                        showGlobalToast({ severity: "success", summary: "Exemplaire supprimé" });
                        afterDeleteUnit?.();
                    })
                    .catch(() => undefined);
            },
        });
    }

    return (
        <DeleteButton
            label={`Supprimer un exemplaire (erreur de saisie) : ${itemLabel}`}
            onClick={requestDeleteUnit}
        />
    );
}
