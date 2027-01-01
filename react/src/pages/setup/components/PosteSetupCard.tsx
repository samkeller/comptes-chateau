import { useCallback, useEffect, useState } from "react";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import { AddButton, ConfirmButton, DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { Column } from "primereact/column";
import { ColorPicker, ColorPickerChangeEvent } from "primereact/colorpicker";
import { DataTable } from "primereact/datatable";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import { InputText } from "primereact/inputtext";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { useGlobalToast } from "../../../context/useGlobalToast";
import { AccountLinePoste } from "../../../interfaces/AccountLinePoste";
import { DEFAULT_SETUP_COLOR, fromColorPickerValue, isHexColor, toColorPickerValue } from "../setupUtils";
import AccountLinePosteService from "../../../services/AccountLinePosteService";
import type { SavePostePayload } from "@chocosous/shared";
import ColorDot from "@/components/atoms/ColorDot";

const NEW_POSTE_ROW_ID = -1;
const POSTE_CONFIRM_GROUP = "poste-setup-delete";

const buildEmptyPosteDraft = (): SavePostePayload => ({
    label: "",
    color: DEFAULT_SETUP_COLOR
});

const service = new AccountLinePosteService();

type PosteTableRow = AccountLinePoste & {
    uiEditing: boolean;
}

interface PosteSetupCardProps {
    accountId: number;
}

export default function PosteSetupCard({ accountId }: PosteSetupCardProps) {
    const responsiveTableProps = useResponsiveDataTable<PosteTableRow[]>();
    const showToast = useGlobalToast();

    const [postes, setPostes] = useState<AccountLinePoste[]>([]);
    const [loading, setLoading] = useState<boolean>(false);

    const loadPostes = useCallback((id: number): void => {
        setLoading(true);
        service
            .getAllAccountPostes(id)
            .then(setPostes)
            .finally(() => {
                setLoading(false);
            });
    }, []);

    useEffect(() => {
        loadPostes(accountId);
    }, [loadPostes, accountId]);

    const [draftByPosteId, setDraftByPosteId] = useState<Record<number, SavePostePayload>>({
        [NEW_POSTE_ROW_ID]: buildEmptyPosteDraft()
    });

    const tableRows: PosteTableRow[] = [
        ...postes.map((poste) => {
            const draft = draftByPosteId[poste.id];
            if (!draft) {
                return {
                    ...poste,
                    uiEditing: false
                };
            }

            return {
                ...poste,
                ...draft,
                uiEditing: true
            };
        }),
        {
            id: NEW_POSTE_ROW_ID,
            ...draftByPosteId[NEW_POSTE_ROW_ID],
            linkedAccountLines: 0,
            uiEditing: true
        } as PosteTableRow
    ];

    const isNewPosteRow = (row: PosteTableRow): boolean => row.id === NEW_POSTE_ROW_ID;

    const updateRowDraft = (rowId: number, patch: Partial<SavePostePayload>) => {
        setDraftByPosteId((prev) => {
            const sourceDraft = prev[rowId] ?? buildEmptyPosteDraft();
            return {
                ...prev,
                [rowId]: {
                    ...sourceDraft,
                    ...patch
                }
            };
        });
    };

    const validatePoste = (payload: SavePostePayload): boolean => {
        if (!payload.label.trim()) {
            showToast({ severity: "error", summary: "Validation", detail: "Le label du poste est obligatoire" });
            return false;
        }

        if (!isHexColor(payload.color)) {
            showToast({ severity: "error", summary: "Validation", detail: "La couleur doit etre au format #RRGGBB" });
            return false;
        }

        return true;
    };

    const createPoste = () => {
        const newPoste = draftByPosteId[NEW_POSTE_ROW_ID] ?? buildEmptyPosteDraft();

        if (!validatePoste(newPoste)) {
            return;
        }

        service
            .createAccountPoste(accountId, {
                ...newPoste,
                label: newPoste.label.trim()
            })
            .then(() => {
                setDraftByPosteId((prev) => ({
                    ...prev,
                    [NEW_POSTE_ROW_ID]: buildEmptyPosteDraft()
                }));
                showToast({ severity: "success", summary: "Poste créé" });
                return loadPostes(accountId);
            })
    };

    const startEditPoste = (poste: AccountLinePoste) => {
        setDraftByPosteId((prev) => ({
            ...prev,
            [poste.id]: {
                label: poste.label,
                color: poste.color
            }
        }));
    };

    const savePoste = (rowId: number) => {
        const editingPosteDraft = draftByPosteId[rowId];
        if (!editingPosteDraft) {
            return;
        }

        if (!validatePoste(editingPosteDraft)) {
            return;
        }

        service
            .updateAccountPoste(accountId, rowId, {
                ...editingPosteDraft,
                label: editingPosteDraft.label.trim()
            })
            .then(() => {
                setDraftByPosteId((prev) => {
                    const next = { ...prev };
                    delete next[rowId];
                    return next;
                });

                return loadPostes(accountId);
            })
            .then(() => {
                showToast({ severity: "success", summary: "Poste mis à jour" });
            })
    };

    const requestDeletePoste = (poste: AccountLinePoste) => {
        const dialog = confirmDialog({
            ...DELETE_CONFIRMATION,
            group: POSTE_CONFIRM_GROUP,
            header: "Supprimer le poste",
            message: `Le poste "${poste.label}" sera supprimé. ${poste.linkedAccountLines ?? 0} opération(s) liée(s) n'auront plus de poste. Continuer ?`,
            accept: () => {
                dialog.hide();

                service
                    .deleteAccountPoste(accountId, poste.id)
                    .then(() => loadPostes(accountId))
                    .then(() => {
                        showToast({ severity: "success", summary: "Poste supprimé" });
                    })
            }
        });
    };

    return (
        <>
            <ConfirmDialog group={POSTE_CONFIRM_GROUP} />
            <DataTable
                value={tableRows}
                loading={loading}
                size="small"
                dataKey="id"
                cellMemo
                {...responsiveTableProps}
            >
                <Column
                    header="Label"
                    body={(row: PosteTableRow) => {
                        if (!row.uiEditing) {
                            return row.label;
                        }

                        return (
                            <InputText
                                value={row.label}
                                onChange={(event) => updateRowDraft(row.id, { label: event.target.value })}
                                className="w-full"
                                placeholder={isNewPosteRow(row) ? "Nouveau poste" : undefined}
                            />
                        );
                    }}
                />
                <Column
                    header="Couleur"
                    body={(row: PosteTableRow) => {
                        if (!row.uiEditing) {
                            return (
                                <span className="inline-flex items-center gap-2">
                                    <ColorDot color={row.color} size="1rem" />
                                </span>
                            );
                        }

                        return (
                            <ColorPicker
                                format="hex"
                                value={toColorPickerValue(row.color)}
                                onChange={(event: ColorPickerChangeEvent) => updateRowDraft(row.id, {
                                    color: fromColorPickerValue(event.value)
                                })}
                            />
                        );
                    }}
                />
                <Column
                    header="Ops liées"
                    body={(row: PosteTableRow) => isNewPosteRow(row) ? "-" : (row.linkedAccountLines ?? 0)}
                />
                <Column
                    header="Actions"
                    body={(row: PosteTableRow) => (
                        <div className="flex gap-1">
                            {
                                row.uiEditing ?
                                    isNewPosteRow(row) ?
                                        <AddButton onClick={createPoste} /> :
                                        <ConfirmButton label="Enregistrer" onClick={() => savePoste(row.id)} /> :
                                    !isNewPosteRow(row) &&
                                    <EditButton onClick={() => startEditPoste(row)} />
                            }
                            {
                                !isNewPosteRow(row) &&
                                <DeleteButton onClick={() => requestDeletePoste(row)} />
                            }
                        </div>
                    )}
                />
            </DataTable>
        </>
    );
}

