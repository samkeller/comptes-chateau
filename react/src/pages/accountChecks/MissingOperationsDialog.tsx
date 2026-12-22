import { useState } from "react";
import { FloatLabel } from "primereact/floatlabel";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { AddButton, CancelButton, ConfirmButton } from "@/components/atoms/actions/ActionButtons";
import AccountLineNatureDropdown from "@/components/atoms/accountLine/AccountLineNatureDropdown";
import AccountLinePosteDropdown from "@/components/atoms/accountLine/AccountLinePosteDropdown";
import Optional from "@/components/atoms/form/Optional";
import { useGlobalToast } from "@/context/useGlobalToast";
import type { BanquePostaleImportMatchingCandidate } from "@/interfaces/Externals/BanquePostaleImportResult";
import OperationLabelAutocomplete from "@/pages/accountBook/atoms/OperationLabelAutocomplete";
import AccountLineService from "@/services/AccountLineService";
import { parseDateToDisplay } from "@/utils/DatesUtils";
import { toMonetaryAmount } from "@/utils/NumberUtils";

interface MissingOperationsDialogProps {
    accountId: number;
    /** Opérations du relevé absentes de l'application. */
    operations: BanquePostaleImportMatchingCandidate[];
    onCreated: (operation: BanquePostaleImportMatchingCandidate) => void;
    onHide: () => void;
}

const accountLineService = new AccountLineService();

/** Liste les opérations du relevé jamais saisies et permet de les créer une par une. */
export default function MissingOperationsDialog({ accountId, operations, onCreated, onHide }: MissingOperationsDialogProps) {
    const [selected, setSelected] = useState<BanquePostaleImportMatchingCandidate | null>(null);

    if (selected) {
        return (
            <CreateMissingOperationDialog
                accountId={accountId}
                operation={selected}
                onCreated={() => {
                    setSelected(null);
                    onCreated(selected);
                }}
                onHide={() => setSelected(null)}
            />
        );
    }

    return (
        <AppDialog visible size="md" header="Opérations absentes de l'application" onHide={onHide}>
            <p className="mb-3 text-sm text-muted-color">
                Ces opérations du relevé ne correspondent à aucune opération saisie.
            </p>
            <ul className="flex flex-col">
                {operations.map((operation) => (
                    <li key={operation.id} className="flex items-center gap-3 border-b border-surface py-2 last:border-b-0">
                        <OperationSummary operation={operation} />
                        <AddButton label={`Ajouter « ${operation.label} »`} onClick={() => setSelected(operation)} />
                    </li>
                ))}
            </ul>
        </AppDialog>
    );
}

function OperationSummary({ operation }: { operation: BanquePostaleImportMatchingCandidate }) {
    return (
        <>
            <div className="min-w-0 flex-1">
                <div className="wrap-break-word">{operation.label}</div>
                <div className="text-sm text-muted-color">{parseDateToDisplay(operation.dateOperation)}</div>
            </div>
            <span className="shrink-0 font-semibold tabular-nums">{toMonetaryAmount(operation.amount)}</span>
        </>
    );
}

interface CreateMissingOperationDialogProps {
    accountId: number;
    operation: BanquePostaleImportMatchingCandidate;
    onCreated: () => void;
    onHide: () => void;
}

/** Le montant et la date font foi sur le relevé : seuls le libellé, le poste et la nature se saisissent. */
function CreateMissingOperationDialog({ accountId, operation, onCreated, onHide }: CreateMissingOperationDialogProps) {
    const [label, setLabel] = useState<string>("");
    const [posteId, setPosteId] = useState<number | null>(null);
    const [natureId, setNatureId] = useState<number | null>(null);
    const [saving, setSaving] = useState<boolean>(false);
    const showGlobalToast = useGlobalToast();

    function handleSubmit(): void {
        setSaving(true);
        accountLineService
            .saveAccountLine(accountId, {
                label: label.trim(),
                posteId,
                natureId,
                dateOperation: operation.dateOperation,
                dateValeur: operation.dateOperation,
                isChecked: true,
                debit: operation.amount < 0 ? Math.abs(operation.amount) : 0,
                credit: operation.amount > 0 ? operation.amount : 0,
            }, operation.compositeExternalId)
            .then(() => {
                showGlobalToast({ severity: "success", summary: "Opération ajoutée", detail: "Elle est déjà vérifiée et rattachée au relevé." });
                onCreated();
            })
            // Erreur affichée par l'intercepteur ; le formulaire reste ouvert.
            .catch(() => setSaving(false));
    }

    return (
        <AppDialog
            visible
            size="md"
            header="Ajouter l'opération absente"
            onHide={onHide}
            footer={
                <div>
                    <CancelButton showLabel onClick={onHide} disabled={saving} />
                    <ConfirmButton showLabel label="Ajouter" onClick={handleSubmit} loading={saving} disabled={label.trim().length === 0} />
                </div>
            }
        >
            <div className="flex items-center gap-3 rounded-border bg-surface-0 p-3">
                <OperationSummary operation={operation} />
            </div>
            <div className="flex flex-col gap-8 pt-8">
                <OperationLabelAutocomplete
                    accountId={accountId}
                    operationLabel={label}
                    changeLabel={setLabel}
                    bankLabel={operation.label}
                    selectOperation={(suggestion) => {
                        setLabel(suggestion.label);
                        setPosteId((current) => suggestion.posteId ?? current);
                        setNatureId((current) => suggestion.natureId ?? current);
                    }}
                />
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-2">
                    <FloatLabel>
                        <AccountLinePosteDropdown
                            id="poste"
                            accountId={accountId}
                            value={posteId}
                            onChange={(event) => setPosteId(event.value ?? null)}
                            className="w-full"
                            showClear
                        />
                        <label htmlFor="poste">Poste <Optional /></label>
                    </FloatLabel>
                    <FloatLabel>
                        <AccountLineNatureDropdown
                            id="nature"
                            value={natureId}
                            onChange={(event) => setNatureId(event.value ?? null)}
                            className="w-full"
                            showClear
                        />
                        <label htmlFor="nature">Nature <Optional /></label>
                    </FloatLabel>
                </div>
            </div>
        </AppDialog>
    );
}
