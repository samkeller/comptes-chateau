import { AddButton, DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import { BooleanIcon } from "@/components/datatableBodys/BooleanIcon";
import { ColoredLabel } from "@/components/datatableBodys/ColoredLabel";
import { useAccountId } from "@/hooks/useAccountId";
import BudgetService from "@/services/BudgetService";
import { toMonetaryAmount } from "@/utils/NumberUtils";
import type { BudgetHistoryDto, BudgetItemDto, BudgetPosteHistoryDto } from "@chocosous/shared";
import { Column } from "primereact/column";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import BudgetPosteAverage from "./BudgetPosteAverage";
import type { BudgetItemDialogContext } from "./BudgetItemDialog";

/**
 * Ligne du tableau : une ligne de budget, ou une ligne calculée pour un poste qui dépense sans budget
 * (elle n'existe pas en base, son bouton en crée une préremplie).
 */
type BudgetTableRow =
    | { key: string; item: BudgetItemDto; poste: BudgetPosteHistoryDto | undefined }
    | { key: string; item: null; poste: BudgetPosteHistoryDto };

const muted = <span className="text-muted-color">-</span>;

export default function BudgetItemsTable() {
    const accountId = useAccountId();
    const navigate = useNavigate();
    const responsiveTableProps = useResponsiveDataTable<BudgetTableRow[]>();
    const [lines, setLines] = useState<BudgetItemDto[]>([]);
    const [history, setHistory] = useState<BudgetHistoryDto | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    /** Recharge aussi l'historique : les écarts dépendent du budget qui vient de changer. */
    const loadBudget = useCallback((): Promise<void> => {
        const service = new BudgetService();
        return Promise.all([
            service.getAccountBudgetItems(accountId).then(setLines),
            service.getBudgetHistory(accountId).then(setHistory).catch(() => setHistory(null)),
        ]).then(() => undefined);
    }, [accountId]);

    useEffect(() => {
        // Chargement des lignes de budget et de l'historique du compte (état piloté par l'API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        void loadBudget().finally(() => setLoading(false));
    }, [loadBudget]);

    const rows = useMemo((): BudgetTableRow[] => {
        const posteById = new Map(history?.postes.map((poste) => [poste.posteId, poste]) ?? []);
        const itemRows: BudgetTableRow[] = lines.map((item) => ({
            key: `item-${item.id}`,
            item,
            poste: item.poste ? posteById.get(item.poste.id) : undefined,
        }));
        const noBudgetRows: BudgetTableRow[] = (history?.postes ?? [])
            .filter((poste) => poste.insight === "noBudget")
            .map((poste) => ({ key: `poste-${poste.posteId}`, item: null, poste }));

        return [...itemRows, ...noBudgetRows];
    }, [lines, history]);

    const deleteLine = async (line: BudgetItemDto): Promise<void> => {
        setDeletingId(line.id);
        try {
            await new BudgetService().deleteAccountBudgetItem(accountId, line.id);
            await loadBudget();
        } finally {
            setDeletingId(null);
        }
    };

    const confirmDeleteLine = (line: BudgetItemDto): void => {
        confirmDialog({
            ...DELETE_CONFIRMATION,
            header: "Supprimer la ligne de budget",
            message: `Supprimer la ligne de budget « ${line.label} » ?`,
            accept: () => void deleteLine(line),
        });
    };

    /** Création préremplie : la moyenne arrondie à 10 €, en dépense. L'utilisateur la valide ou la corrige. */
    const addBudgetLineFor = (poste: BudgetPosteHistoryDto): void => {
        const prefill = new URLSearchParams({
            posteId: String(poste.posteId),
            amount: String(-Math.round(poste.monthlyAverage / 10) * 10),
            label: poste.posteLabel,
        });
        navigate(`new?${prefill}`);
    };

    const dialogContext: BudgetItemDialogContext = { lines, history, refresh: loadBudget };

    return (
        <>
            <ConfirmDialog />
            {/* Le dialogue de modification a besoin des lignes chargées pour retrouver la sienne. */}
            {!loading && <Outlet context={dialogContext} />}
            <div className="flex justify-end mb-6">
                <AddButton showLabel label="Ajouter une ligne" onClick={() => navigate("new")} disabled={loading} />
            </div>

            <DataTable<BudgetTableRow[]>
                value={rows}
                loading={loading}
                size="small"
                dataKey="key"
                emptyMessage="Aucune ligne de budget."
                rowClassName={(row: BudgetTableRow) => (row.item && !row.item.isActive ? "opacity-60" : "")}
                {...responsiveTableProps}
            >
                <Column
                    header="Poste"
                    body={(row: BudgetTableRow) => {
                        const poste = row.item ? row.item.poste : { label: row.poste.posteLabel, color: row.poste.posteColor };
                        return poste ? <ColoredLabel data={poste} /> : <span className="text-muted-color">Sans poste</span>;
                    }}
                />
                <Column header="Libellé" body={(row: BudgetTableRow) => row.item?.label ?? muted} />
                <Column
                    header="Montant"
                    align="right"
                    body={(row: BudgetTableRow) => (row.item ? toMonetaryAmount(row.item.amount) : muted)}
                />
                <Column
                    header={`Moyenne réelle (${history?.monthCount ?? 12} mois)`}
                    align="right"
                    body={(row: BudgetTableRow) => (row.poste ? <BudgetPosteAverage poste={row.poste} /> : muted)}
                />
                <Column
                    header="Actif"
                    align="center"
                    body={(row: BudgetTableRow) => (row.item ? <BooleanIcon value={row.item.isActive} /> : null)}
                />
                <Column
                    header=""
                    align="right"
                    body={(row: BudgetTableRow) => (
                        <div className="flex justify-end gap-2">
                            {row.item ? (
                                <>
                                    <EditButton
                                        label="Modifier la ligne de budget"
                                        onClick={() => navigate(String(row.item.id))}
                                        disabled={deletingId !== null}
                                    />
                                    <DeleteButton
                                        label="Supprimer la ligne de budget"
                                        onClick={() => confirmDeleteLine(row.item)}
                                        loading={deletingId === row.item.id}
                                        disabled={deletingId !== null}
                                    />
                                </>
                            ) : (
                                <AddButton label={`Ajouter une ligne de budget ${row.poste.posteLabel}`} onClick={() => addBudgetLineFor(row.poste)} />
                            )}
                        </div>
                    )}
                />
            </DataTable>
        </>
    );
}
