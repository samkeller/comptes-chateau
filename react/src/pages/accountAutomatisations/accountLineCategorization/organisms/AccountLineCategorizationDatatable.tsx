import { ColoredLabel } from "@/components/datatableBodys/ColoredLabel";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import AccountLineNatureDropdown from "@/components/atoms/accountLine/AccountLineNatureDropdown";
import AccountLinePosteDropdown from "@/components/atoms/accountLine/AccountLinePosteDropdown";
import AccountLineRule from "@/interfaces/AccountLineRule";
import { CancelButton, ConfirmButton, DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { Card } from "primereact/card";
import { Column } from "primereact/column";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import { InputText } from "primereact/inputtext";
import { useMemo, useState } from "react";

interface AccountLineCategorizationDatatableProps {
    accountLineRules: AccountLineRule[];
    onDelete: (id: number) => Promise<void>;
    onUpdate: (
        id: number,
        label: string,
        accountId: number,
        posteId?: number | null,
        natureId?: number | null
    ) => Promise<boolean>;
}

interface EditDraft {
    pattern: string;
    label: string;
    posteId: number | null;
    natureId: number | null;
    accountId: number;
}

interface CategorizationTableRow extends AccountLineRule {
    uiEditing: boolean;
    uiPosteId: number | null;
    uiNatureId: number | null;
    uiAccountId: number;
}

export default function AccountLineCategorizationDatatable({
    accountLineRules,
    onDelete,
    onUpdate,
}: AccountLineCategorizationDatatableProps) {
    const responsiveTableProps = useResponsiveDataTable<CategorizationTableRow[]>();
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [draft, setDraft] = useState<EditDraft | null>(null);

    const isEditing = (row: AccountLineRule): boolean => editingId !== null && Number(editingId) === Number(row.id);

    const canSave = useMemo(() => {
        if (!draft) {
            return false;
        }

        return draft.pattern.trim().length > 0 && (draft.posteId !== null || draft.natureId !== null);
    }, [draft]);

    const tableRows = useMemo<CategorizationTableRow[]>(() => {
        return accountLineRules.map((rule) => {
            const rowIsEditing = editingId !== null && Number(editingId) === Number(rule.id) && !!draft;

            if (!rowIsEditing || !draft) {
                return {
                    ...rule,
                    uiEditing: false,
                    uiLabel: rule.label,
                    uiPattern: rule.pattern,
                    uiPosteId: rule.posteId ?? null,
                    uiNatureId: rule.natureId ?? null,
                    uiAccountId: rule.accountId,
                };
            }

            return {
                ...rule,
                uiEditing: true,
                uiLabel: draft.label,
                uiPattern: draft.pattern,
                uiPosteId: draft.posteId,
                uiNatureId: draft.natureId,
                uiAccountId: draft.accountId,
            };
        });
    }, [accountLineRules, editingId, draft]);

    const startEdit = (rule: AccountLineRule) => {
        setEditingId(rule.id);
        setDraft({
            pattern: rule.pattern,
            label: rule.label,
            accountId: rule.accountId,
            posteId: rule.posteId ?? null,
            natureId: rule.natureId ?? null,
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setDraft(null);
    };

    const saveEdit = async () => {
        if (!draft || editingId === null || !canSave) {
            return;
        }

        setIsSaving(true);
        try {
            const didSave = await onUpdate(
                editingId,
                draft.label,
                draft.accountId,
                draft.posteId,
                draft.natureId,
            );

            if (didSave) {
                cancelEdit();
            }
        } finally {
            setIsSaving(false);
        }
    };

    const requestDelete = (rule: AccountLineRule) => {
        confirmDialog({
            ...DELETE_CONFIRMATION,
            header: "Supprimer la règle",
            message: `La règle "${rule.pattern}" sera supprimée. Continuer ?`,
            accept: async () => {
                await onDelete(rule.id);
            },
        });
    };

    return (
        <Card title="Déjà matchés">
            <ConfirmDialog />
            <DataTable
                key={editingId === null ? "categorization-view" : `categorization-edit-${editingId}`}
                value={tableRows}
                dataKey="id"
                cellMemo
                paginator
                rows={20}
                rowsPerPageOptions={[10, 20, 50]}
                size="small"
                {...responsiveTableProps}
            >
                <Column
                    field="label"
                    header="Libellé"
                    body={(rowData: CategorizationTableRow) => {
                        if (!rowData.uiEditing || !draft) {
                            return rowData.label;
                        }

                        return (
                            <InputText
                                value={rowData.label}
                                onChange={(event) => setDraft((previous) => previous ? {
                                    ...previous,
                                    label: event.target.value,
                                } : previous)}
                                className="w-full"
                                autoFocus
                            />
                        );
                    }}
                />
                <Column
                    field="pattern"
                    header="Pattern"
                />
                <Column
                    field="poste"
                    header="Poste"
                    body={(rowData: CategorizationTableRow) => {
                        if (!rowData.uiEditing || !draft) {
                            return rowData.poste ? <ColoredLabel data={{ label: rowData.poste.label, color: rowData.poste.color }} /> : null;
                        }

                        return (
                            <AccountLinePosteDropdown
                                accountId={rowData.uiAccountId}
                                value={rowData.uiPosteId}
                                onChange={(event) => setDraft((previous) => previous ? {
                                    ...previous,
                                    posteId: event.value === "null" ? null : ((event.value as number | null) ?? null),
                                } : previous)}
                                showClear
                                showNullOption
                                className="w-full"
                            />
                        );
                    }}
                ></Column>
                <Column
                    field="nature"
                    header="Nature"
                    body={(rowData: CategorizationTableRow) => {
                        if (!rowData.uiEditing || !draft) {
                            return rowData.nature ? <ColoredLabel data={{ label: rowData.nature.label, color: rowData.nature.color }} /> : null;
                        }

                        return (
                            <AccountLineNatureDropdown
                                value={rowData.uiNatureId}
                                onChange={(event) => setDraft((previous) => previous ? {
                                    ...previous,
                                    natureId: (event.value as number | null) ?? null,
                                } : previous)}
                                showClear
                                showNullOption
                                className="w-full"
                            />
                        );
                    }}
                ></Column>
                <Column field="occurrencesCount" header="Occurrences"></Column>
                <Column
                    header="Actions"
                    body={(row: AccountLineRule) =>
                        <div className="flex gap-1 justify-end">
                            {isEditing(row) ? (
                                <>
                                    <ConfirmButton
                                        onClick={() => void saveEdit()}
                                        disabled={!canSave || isSaving}
                                    />
                                    <CancelButton
                                        onClick={cancelEdit}
                                        disabled={isSaving}
                                    />
                                </>
                            ) : (
                                <>
                                    <EditButton
                                        onClick={() => startEdit(row)}
                                        disabled={editingId !== null}
                                    />
                                    <DeleteButton
                                        onClick={() => requestDelete(row)}
                                        disabled={editingId !== null}
                                    />
                                </>
                            )}
                        </div>
                    }
                />
            </DataTable>
        </Card>
    );
}
