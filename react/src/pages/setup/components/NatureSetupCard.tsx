import { useCallback, useEffect, useState } from "react";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import { AddButton, ConfirmButton, DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { Card } from "primereact/card";
import { Checkbox, CheckboxChangeEvent } from "primereact/checkbox";
import { Column } from "primereact/column";
import { ColorPicker, ColorPickerChangeEvent } from "primereact/colorpicker";
import { DataTable } from "primereact/datatable";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import { InputText } from "primereact/inputtext";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { BooleanIcon } from "../../../components/datatableBodys/BooleanIcon";
import { useGlobalToast } from "../../../context/useGlobalToast";
import { AccountLineNature } from "../../../interfaces/AccountLineNature";
import { DEFAULT_SETUP_COLOR, fromColorPickerValue, isHexColor, toColorPickerValue } from "../setupUtils";
import AccountLineNatureService from "../../../services/AccountLineNatureService";
import type { SaveNaturePayload } from "@chocosous/shared";
import TooltipInfoIcon from "../../../components/TooltipInfoIcon";
import ColorDot from "@/components/atoms/ColorDot";

const NEW_NATURE_ROW_ID = -1;
const NATURE_CONFIRM_GROUP = "nature-setup-delete";

const buildEmptyNatureDraft = (): SaveNaturePayload => ({
    label: "",
    color: DEFAULT_SETUP_COLOR,
    isHorsCompte: false
});

const service = new AccountLineNatureService();

type NatureTableRow = AccountLineNature & {
    uiEditing: boolean;
}

export default function NatureSetupCard() {
    const responsiveTableProps = useResponsiveDataTable<NatureTableRow[]>();
    const [natures, setNatures] = useState<AccountLineNature[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    const showToast = useGlobalToast();

    const [draftByNatureId, setDraftByNatureId] = useState<Record<number, SaveNaturePayload>>({
        [NEW_NATURE_ROW_ID]: buildEmptyNatureDraft()
    });

    const loadNatures = useCallback((): void => {
        setLoading(true);
        service
            .getAllNatures()
            .then(setNatures)
            .finally(() => {
                setLoading(false);
            });
    }, []);

    useEffect(() => {
        // Chargement initial des natures (état piloté par l'API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadNatures();
    }, [loadNatures]);



    const tableRows: NatureTableRow[] = [
        ...natures.map((nature) => {
            const draft = draftByNatureId[nature.id];
            if (!draft) {
                return {
                    ...nature,
                    uiEditing: false
                };
            }

            return {
                ...nature,
                ...draft,
                uiEditing: true
            };
        }),
        {
            id: NEW_NATURE_ROW_ID,
            ...draftByNatureId[NEW_NATURE_ROW_ID],
            linkedAccountLines: 0,
            uiEditing: true
        } as NatureTableRow
    ];

    const isNewNatureRow = (row: NatureTableRow): boolean => row.id === NEW_NATURE_ROW_ID;

    const updateRowDraft = (rowId: number, patch: Partial<SaveNaturePayload>) => {
        setDraftByNatureId((prev) => {
            const sourceDraft = prev[rowId] ?? buildEmptyNatureDraft();
            return {
                ...prev,
                [rowId]: {
                    ...sourceDraft,
                    ...patch
                }
            };
        });
    };

    const validateNature = (payload: SaveNaturePayload): boolean => {
        if (!payload.label.trim()) {
            showToast({ severity: "warn", summary: "Validation", detail: "Le label de la nature est obligatoire" });
            return false;
        }

        if (!isHexColor(payload.color)) {
            showToast({ severity: "warn", summary: "Validation", detail: "La couleur doit etre au format #RRGGBB" });
            return false;
        }

        return true;
    };

    const createNature = () => {
        const newNature = draftByNatureId[NEW_NATURE_ROW_ID] ?? buildEmptyNatureDraft();

        if (!validateNature(newNature)) {
            return;
        }

        service
            .createNature({
                ...newNature,
                label: newNature.label.trim()
            })
            .then(() => {
                setDraftByNatureId((prev) => ({
                    ...prev,
                    [NEW_NATURE_ROW_ID]: buildEmptyNatureDraft()
                }));
                showToast({ severity: "success", summary: "Nature créée" });
                return loadNatures();
            })
    };

    /**
     * Ajoute la ligne à la map.
     * @param nature La nature à éditer
     */
    const startEditNature = (nature: AccountLineNature) => {
        setDraftByNatureId((prev) => ({
            ...prev,
            [nature.id]: {
                label: nature.label,
                color: nature.color,
                isHorsCompte: nature.isHorsCompte
            }
        }));
    };

    const saveNature = (rowId: number) => {
        const editingNatureDraft = draftByNatureId[rowId];
        if (!editingNatureDraft) {
            return;
        }

        if (!validateNature(editingNatureDraft)) {
            return;
        }

        service
            .updateNature(rowId, {
                ...editingNatureDraft,
                label: editingNatureDraft.label.trim()
            })
            .then(() => {
                // reset
                setDraftByNatureId((prev) => {
                    const next = { ...prev };
                    delete next[rowId];
                    return next;
                });

                return loadNatures();
            })
            .then(() => {
                showToast({ severity: "success", summary: "Nature mise à jour" });
            })
    };

    const requestDeleteNature = (nature: AccountLineNature) => {
        const dialog = confirmDialog({
            ...DELETE_CONFIRMATION,
            group: NATURE_CONFIRM_GROUP,
            header: "Supprimer la nature",
            message: `La nature "${nature.label}" sera supprimée. ${nature.linkedAccountLines ?? 0} opération(s) liée(s) perdront leur nature. Continuer ?`,
            accept: () => {
                service
                    .deleteNature(nature.id)
                    .then(() => loadNatures())
                    .then(() => {
                        showToast({ severity: "success", summary: "Nature supprimée" });
                        dialog.hide();
                    })
            }
        });
    };

    return (
        <Card title="Natures de dépense" className="h-full">
            <ConfirmDialog group={NATURE_CONFIRM_GROUP} />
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
                    body={(row: NatureTableRow) => {
                        if (!row.uiEditing)
                            return row.label;

                        return (
                            <InputText
                                value={row.label}
                                onChange={(event) => updateRowDraft(row.id, { label: event.target.value })}
                                className="w-full"
                                placeholder={isNewNatureRow(row) ? "Nouvelle nature" : undefined}
                            />
                        );
                    }}
                />
                <Column
                    header="Couleur"
                    body={(row: NatureTableRow) => {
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
                    header={<span>Hors compte <TooltipInfoIcon tooltipText="Non pris en compte dans le solde du compte." /> </span>}
                    body={(row: NatureTableRow) => {
                        if (!row.uiEditing)
                            return <BooleanIcon value={row.isHorsCompte} />;

                        return (
                            <Checkbox
                                checked={row.isHorsCompte}
                                onChange={(event: CheckboxChangeEvent) => updateRowDraft(row.id, { isHorsCompte: !!event.checked })}
                            />
                        );
                    }}
                />
                <Column
                    header="Ops liées"
                    body={(row: NatureTableRow) => isNewNatureRow(row) ? "-" : (row.linkedAccountLines ?? 0)}
                />
                <Column
                    header="Actions"
                    body={(row: NatureTableRow) => (
                        <div className="flex gap-1">
                            {
                                row.uiEditing ?
                                    isNewNatureRow(row) ?
                                        <AddButton onClick={() => createNature()} /> :
                                        <ConfirmButton label="Enregistrer" onClick={() => saveNature(row.id)} /> :
                                    !isNewNatureRow(row) &&
                                    <EditButton onClick={() => startEditNature(row)} />
                            }
                            {
                                !isNewNatureRow(row) &&
                                <DeleteButton onClick={() => requestDeleteNature(row)} />
                            }
                        </div>
                    )}
                />
            </DataTable>
        </Card>
    );
}
