import { AddButton, CancelButton, ConfirmButton, DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import AccountLinePosteDropdown from "@/components/atoms/accountLine/AccountLinePosteDropdown";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputSwitch } from "primereact/inputswitch";
import { ProgressSpinner } from "primereact/progressspinner";
import { useCallback, useEffect, useState } from "react";
import { ColoredLabel } from "../../components/datatableBodys/ColoredLabel";
import BudgetService from "../../services/BudgetService";
import { toMonetaryAmount } from "../../utils/NumberUtils";
import { BooleanIcon } from "@/components/datatableBodys/BooleanIcon";
import { useAccountId } from "../../hooks/useAccountId";
import type { BudgetItemDto, SaveBudgetItemPayload } from "@chocosous/shared";

interface BudgetDraft {
    label: string;
    amount: number;
    isActive: boolean;
    sortOrder: number;
    posteId: number | null;
}

const emptyDraft: BudgetDraft = {
    label: "",
    amount: 0,
    isActive: true,
    sortOrder: 0,
    posteId: null,
};

export default function BudgetItemsTable() {
    const accountId = useAccountId();
    const [lines, setLines] = useState<BudgetItemDto[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [editingId, setEditingId] = useState<number | "new" | null>(null);
    const [draft, setDraft] = useState<BudgetDraft>(emptyDraft);

    const loadBudgetLines = useCallback((): Promise<void> => {
        setLoading(true);
        return new BudgetService().getAccountBudgetItems(accountId)
            .then(setLines)
            .finally(() => setLoading(false));
    }, [accountId]);

    useEffect(() => {
        // Chargement des lignes de budget du compte (état piloté par l'API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadBudgetLines();
    }, [loadBudgetLines]);

    const refreshBudgetLines = (): Promise<void> => {
        return new BudgetService().getAccountBudgetItems(accountId).then(setLines);
    };

    const startCreate = (): void => {
        const nextSortOrder = lines.reduce((max, line) => Math.max(max, line.sortOrder), 0) + 1;
        setEditingId("new");
        setDraft({ ...emptyDraft, sortOrder: nextSortOrder });
    };

    const startEdit = (line: BudgetItemDto): void => {
        setEditingId(line.id);
        setDraft({
            label: line.label,
            amount: Number(line.amount ?? 0),
            isActive: line.isActive,
            sortOrder: line.sortOrder,
            posteId: line.poste?.id ?? null,
        });
    };

    const cancelEdit = (): void => {
        setEditingId(null);
        setDraft(emptyDraft);
    };

    const saveDraft = async (): Promise<void> => {
        if (draft.label.trim().length === 0) {
            return;
        }

        const payload: SaveBudgetItemPayload = {
            label: draft.label.trim(),
            amount: Number(draft.amount ?? 0),
            isActive: draft.isActive,
            sortOrder: Number(draft.sortOrder ?? 0),
            posteId: draft.posteId,
        };

        setSaving(true);
        try {
            const service = new BudgetService();
            if (editingId === "new") {
                await service.createAccountBudgetItem(accountId, payload);
            } else if (typeof editingId === "number") {
                await service.updateAccountBudgetItem(accountId, editingId, payload);
            }

            await refreshBudgetLines();
            cancelEdit();
        } finally {
            setSaving(false);
        }
    };

    const deleteLine = async (line: BudgetItemDto): Promise<void> => {
        setSaving(true);
        try {
            await new BudgetService().deleteAccountBudgetItem(accountId, line.id);
            await refreshBudgetLines();
            if (editingId === line.id) {
                cancelEdit();
            }
        } finally {
            setSaving(false);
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

    return (
        <>
            <ConfirmDialog />
            <div className="flex justify-end mb-3">
                <AddButton
                    showLabel
                    onClick={startCreate}
                    disabled={saving || loading || editingId !== null}
                />
            </div>

            {loading && (
                <div className="flex justify-center p-12">
                    <ProgressSpinner />
                </div>
            )}

            {!loading && (lines.length > 0 || editingId === "new") && (
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse" style={{ borderSpacing: 0 }}>
                        <thead>
                            <tr className="bg-surface-100">
                                <th className="text-left p-2 border border-surface">Poste</th>
                                <th className="text-left p-2 border border-surface">Libellé</th>
                                <th className="text-right p-2 border border-surface">Montant</th>
                                <th className="text-center p-2 border border-surface">Actif</th>
                                <th className="text-right p-2 border border-surface">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {editingId === "new" && (
                                <tr>
                                    <td className="p-2 border border-surface">
                                        <AccountLinePosteDropdown
                                            accountId={accountId}
                                            value={draft.posteId}
                                            onChange={(e) => setDraft((previous) => ({ ...previous, posteId: (e.value as number | null) ?? null }))}
                                            showClear
                                            className="w-full"
                                        />
                                    </td>
                                    <td className="p-2 border border-surface">
                                        <InputText
                                            value={draft.label}
                                            onChange={(e) => setDraft((previous) => ({ ...previous, label: e.target.value }))}
                                            className="w-full"
                                        />
                                    </td>
                                    <td className="p-2 border border-surface text-right">
                                        <InputNumber
                                            value={draft.amount}
                                            onValueChange={(e) => setDraft((previous) => ({ ...previous, amount: e.value ?? 0 }))}
                                            mode="currency"
                                            currency="EUR"
                                            locale="fr-FR"
                                            className="w-full"
                                            inputMode="numeric" // Nécessaire pour téléphone - signe "-"
                                        />
                                    </td>
                                    <td className="text-center p-2 border border-surface">
                                        <InputSwitch
                                            checked={draft.isActive}
                                            onChange={(e) => setDraft((previous) => ({ ...previous, isActive: e.value }))}
                                        />
                                    </td>
                                    <td className="text-right p-2 border border-surface">
                                        <div className="flex justify-end gap-2">
                                            <ConfirmButton onClick={() => void saveDraft()} disabled={saving} />
                                            <CancelButton onClick={cancelEdit} disabled={saving} />
                                        </div>
                                    </td>
                                </tr>
                            )}

                            {lines.map((line) => (
                                <tr key={line.id} className={!line.isActive ? "opacity-60" : undefined}>
                                    <td className="p-2 border border-surface">
                                        {editingId === line.id ? (
                                            <AccountLinePosteDropdown
                                                accountId={accountId}
                                                value={draft.posteId}
                                                onChange={(e) => setDraft((previous) => ({ ...previous, posteId: (e.value as number | null) ?? null }))}
                                                showClear
                                                className="w-full"
                                            />
                                        ) : (
                                            line.poste ? <ColoredLabel data={line.poste} /> : <span className="text-surface-500">Sans poste</span>
                                        )}
                                    </td>
                                    <td className="p-2 border border-surface">
                                        {editingId === line.id ? (
                                            <InputText
                                                value={draft.label}
                                                onChange={(e) => setDraft((previous) => ({ ...previous, label: e.target.value }))}
                                                className="w-full"
                                            />
                                        ) : line.label}
                                    </td>
                                    <td className="text-right p-2 border border-surface">
                                        {editingId === line.id ? (
                                            <InputNumber
                                                value={draft.amount}
                                                onValueChange={(e) => setDraft((previous) => ({ ...previous, amount: e.value ?? 0 }))}
                                                mode="currency"
                                                currency="EUR"
                                                locale="fr-FR"
                                                className="w-full"
                                                inputMode="numeric" // Nécessaire pour téléphone - signe "-"
                                            />
                                        ) : toMonetaryAmount(line.amount)}
                                    </td>
                                    <td className="text-center p-2 border border-surface">
                                        {editingId === line.id ? (
                                            <InputSwitch
                                                checked={draft.isActive}
                                                onChange={(e) => setDraft((previous) => ({ ...previous, isActive: e.value }))}
                                            />
                                        ) :
                                            <BooleanIcon value={line.isActive} />
                                        }
                                    </td>
                                    <td className="text-right p-2 border border-surface">
                                        {editingId === line.id ? (
                                            <div className="flex justify-end gap-2">
                                                <ConfirmButton onClick={() => void saveDraft()} disabled={saving} />
                                                <CancelButton onClick={cancelEdit} disabled={saving} />
                                            </div>
                                        ) : (
                                            <div className="flex justify-end gap-2">
                                                <EditButton onClick={() => startEdit(line)} disabled={saving || editingId !== null} />
                                                <DeleteButton onClick={() => confirmDeleteLine(line)} disabled={saving || editingId !== null} />
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {!loading && lines.length === 0 && editingId !== "new" && (
                <div className="text-surface-500">Aucune ligne de budget.</div>
            )}
        </>
    );
}
