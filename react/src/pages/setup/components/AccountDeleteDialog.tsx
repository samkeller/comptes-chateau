import { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { ProgressSpinner } from "primereact/progressspinner";
import { Message } from "primereact/message";
import { InputText } from "primereact/inputtext";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { CancelButton } from "@/components/atoms/actions/ActionButtons";
import AccountService from "@/services/AccountService";
import type { AccountDeletionSummary } from "@chocosous/shared";
import { toMonetaryAmount } from "@/utils/NumberUtils";

const accountService = new AccountService();

interface Props {
    accountId: number;
    onDeleted: () => void;
    onHide: () => void;
}

export default function AccountDeleteDialog({ accountId, onDeleted, onHide }: Props) {
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [summary, setSummary] = useState<AccountDeletionSummary | null>(null);
    const [confirmText, setConfirmText] = useState("");

    useEffect(() => {
        accountService.getDeletionSummary(accountId)
            .then(setSummary)
            .finally(() => setLoading(false));
    }, [accountId]);

    const canDelete = summary !== null && summary.uncheckedOperationsCount === 0;
    const confirmMatch = confirmText === summary?.label;

    const handleDelete = async () => {
        if (!canDelete || !confirmMatch) return;
        setDeleting(true);
        try {
            await accountService.deleteAccount(accountId);
            onDeleted();
        } catch {
            setDeleting(false);
        }
    };

    const footer = (
        <div className="flex justify-end gap-2">
            <CancelButton label="Annuler" showLabel onClick={onHide} />
            <Button
                label="Supprimer définitivement"
                icon="pi pi-trash"
                severity="danger"
                loading={deleting}
                disabled={!canDelete || !confirmMatch}
                onClick={handleDelete}
            />
        </div>
    );

    return (
        <AppDialog
            size="md"
            visible
            header="Supprimer le compte"
            footer={!loading ? footer : undefined}
            onHide={onHide}
        >
            {loading ? (
                <div className="flex justify-center p-8">
                    <ProgressSpinner />
                </div>
            ) : summary === null ? (
                <Message severity="error" text="Impossible de charger les informations." />
            ) : (
                <div className="flex flex-col gap-4">
                    {summary.uncheckedOperationsCount > 0 && (
                        <Message
                            severity="warn"
                            text={`${summary.uncheckedOperationsCount} opération(s) non vérifiée(s). Vérifiez ou supprimez-les avant de supprimer le compte.`}
                        />
                    )}

                    <p className="m-0">
                        Vous êtes sur le point de supprimer <strong>{summary.label}</strong>.
                        Cette action est <strong>irréversible</strong>.
                    </p>

                    <div className="rounded-lg border border-surface p-4">
                        <h4 className="mt-0 mb-2 text-sm font-semibold text-muted-color">Données supprimées :</h4>
                        <ul className="m-0 list-none p-0 flex flex-col gap-1 text-sm">
                            <SummaryLine label="Opérations" value={summary.operationsCount} />
                            <SummaryLine label="Dépenses récurrentes" value={summary.recurringExpensesCount} />
                            <SummaryLine label="Lignes de budget" value={summary.budgetItemsCount} />
                            <SummaryLine label="Règles d'automatisation" value={summary.rulesCount} />
                        </ul>
                        <div className="mt-3 border-t border-surface pt-3 text-sm">
                            Solde actuel : <strong>{toMonetaryAmount(summary.currentBalance)}</strong>
                        </div>
                    </div>

                    {canDelete && (
                        <div className="flex flex-col gap-2">
                            <label htmlFor="confirm-delete" className="text-sm">
                                Tapez <strong>{summary.label}</strong> pour confirmer :
                            </label>
                            <InputText
                                id="confirm-delete"
                                value={confirmText}
                                onChange={(e) => setConfirmText(e.target.value)}
                                placeholder={summary.label}
                                className="w-full"
                                autoFocus
                            />
                        </div>
                    )}
                </div>
            )}
        </AppDialog>
    );
}

function SummaryLine({ label, value }: { label: string; value: number }) {
    if (value === 0) return null;
    return (
        <li className="flex justify-between">
            <span>{label}</span>
            <strong>{value}</strong>
        </li>
    );
}
