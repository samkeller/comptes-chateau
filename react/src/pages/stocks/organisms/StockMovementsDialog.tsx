import { useCallback, useEffect, useState } from "react";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import StockDashboardService from "@/services/stocks/StockDashboardService";
import { formatDistanceToNow, parseDateToDisplay } from "@/utils/DatesUtils";
import StockMovementTypeTag from "../atoms/StockMovementTypeTag";
import StockMovement from "@/interfaces/stocks/StockMovement";

const dashboardService = new StockDashboardService();
const HISTORY_LIMIT = 50;

interface StockMovementsDialogProps {
    /** Change à chaque modification du stock pour recharger l'historique. */
    refreshKey: number;
    onClose: () => void;
}

/** Historique des derniers mouvements (entrées, consommations, suppressions). */
export default function StockMovementsDialog({ refreshKey, onClose }: StockMovementsDialogProps) {
    const responsiveTableProps = useResponsiveDataTable<StockMovement[]>();
    const [movements, setMovements] = useState<StockMovement[]>([]);
    const [loading, setLoading] = useState(true);

    const loadMovements = useCallback((): void => {
        setLoading(true);
        dashboardService.getLastMovements(HISTORY_LIMIT)
            .then(setMovements)
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        // Rechargement de l'historique à chaque modification du stock (état piloté par l'API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadMovements();
    }, [loadMovements, refreshKey]);

    return (
        <AppDialog visible onHide={onClose} header="Historique" size="sm">
            <DataTable
                value={movements}
                dataKey="id"
                loading={loading}
                size="small"
                paginator rows={10}
                {...responsiveTableProps}
                emptyMessage="Aucun mouvement de stock."
            >
                <Column
                    header="Quand"
                    style={{ width: "10rem" }}
                    body={(movement: StockMovement) => (
                        <div className="flex flex-col gap-1">
                            <span>{formatDistanceToNow(movement.createdAt)}</span>
                            <span className="text-sm text-muted-color">{parseDateToDisplay(movement.createdAt)}</span>
                        </div>
                    )} />
                <Column
                    field="itemLabel"
                    header="Produit"
                />
                <Column
                    header="Contenu"
                    style={{ width: "8rem" }}
                    body={(movement: StockMovement) => `${movement.quantity} ${movement.unit}`}
                />
                <Column
                    field="locationLabel"
                    header="Lieu"
                />
                <Column
                    header="Mouvement"
                    style={{ width: "8rem" }}
                    body={(movement: StockMovement) => <StockMovementTypeTag type={movement.type} />}
                />
            </DataTable>
        </AppDialog>
    );
}
