import { CancelButton, ConfirmButton } from "@/components/atoms/actions/ActionButtons";
import AccountLinePosteDropdown from "@/components/atoms/accountLine/AccountLinePosteDropdown";
import Optional from "@/components/atoms/form/Optional";
import RequiredMark from "@/components/atoms/form/RequiredMark";
import SignedAmountField from "@/components/atoms/form/SignedAmountField";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { useAccountId } from "@/hooks/useAccountId";
import { routePaths } from "@/routes/routePaths";
import BudgetService from "@/services/BudgetService";
import { toMonetaryAmount } from "@/utils/NumberUtils";
import type { BudgetHistoryDto, BudgetItemDto, SaveBudgetItemPayload } from "@chocosous/shared";
import { FloatLabel } from "primereact/floatlabel";
import { InputSwitch } from "primereact/inputswitch";
import { InputText } from "primereact/inputtext";
import { useState } from "react";
import { generatePath, Navigate, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";

/** Données transmises par {@link BudgetItemsTable} à son dialogue. */
export interface BudgetItemDialogContext {
    lines: BudgetItemDto[];
    history: BudgetHistoryDto | null;
    refresh: () => Promise<void>;
}

/**
 * Ajout ou modification d'une ligne de budget (`budgetLines/new` ou `budgetLines/:budgetItemId`).
 * En création, `?posteId=…&amount=…&label=…` préremplit le formulaire (depuis un poste sans budget du tableau).
 */
export default function BudgetItemDialog() {
    const accountId = useAccountId();
    const { budgetItemId } = useParams<{ budgetItemId: string }>();
    const { lines } = useOutletContext<BudgetItemDialogContext>();

    if (budgetItemId === "new") {
        return <BudgetItemForm editedLine={null} />;
    }

    const editedLine = lines.find((line) => String(line.id) === budgetItemId);
    // Ligne supprimée ou d'un autre compte : retour au tableau.
    return editedLine
        ? <BudgetItemForm key={editedLine.id} editedLine={editedLine} />
        : <Navigate to={generatePath(routePaths.account.budgetLines, { accountId: String(accountId) })} replace />;
}

function BudgetItemForm({ editedLine }: { editedLine: BudgetItemDto | null }) {
    const accountId = useAccountId();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { lines, history, refresh } = useOutletContext<BudgetItemDialogContext>();

    const prefilledPosteId = Number(searchParams.get("posteId")) || null;
    const prefilledAmount = Number(searchParams.get("amount")) || 0;

    const [posteId, setPosteId] = useState<number | null>(editedLine?.poste?.id ?? prefilledPosteId);
    const [label, setLabel] = useState<string>(editedLine?.label ?? searchParams.get("label") ?? "");
    const [amount, setAmount] = useState<number>(editedLine?.amount ?? prefilledAmount);
    const [isActive, setIsActive] = useState<boolean>(editedLine?.isActive ?? true);
    const [saving, setSaving] = useState<boolean>(false);

    const posteHistory = history?.postes.find((poste) => poste.posteId === posteId);

    const hideDialog = () => navigate(generatePath(routePaths.account.budgetLines, { accountId: String(accountId) }));

    const save = async (): Promise<void> => {
        if (label.trim().length === 0) {
            return;
        }

        const payload: SaveBudgetItemPayload = {
            label: label.trim(),
            amount,
            isActive,
            sortOrder: editedLine?.sortOrder ?? lines.reduce((max, line) => Math.max(max, line.sortOrder), 0) + 1,
            posteId,
        };

        setSaving(true);
        try {
            const service = new BudgetService();
            if (editedLine) {
                await service.updateAccountBudgetItem(accountId, editedLine.id, payload);
            } else {
                await service.createAccountBudgetItem(accountId, payload);
            }
            await refresh();
            hideDialog();
        } finally {
            setSaving(false);
        }
    };

    const footer = (
        <div>
            <CancelButton showLabel onClick={hideDialog} disabled={saving} />
            <ConfirmButton
                showLabel
                label={editedLine ? "Enregistrer" : "Ajouter"}
                onClick={() => void save()}
                loading={saving}
                disabled={label.trim().length === 0}
            />
        </div>
    );

    return (
        <AppDialog
            visible
            size="md"
            header={editedLine ? "Modifier la ligne de budget" : "Ajouter une ligne de budget"}
            footer={footer}
            backToClose={false}
            onHide={hideDialog}
        >
            <div className="flex flex-col gap-8 pt-5">
                <FloatLabel>
                    <AccountLinePosteDropdown
                        id="poste"
                        accountId={accountId}
                        value={posteId}
                        onChange={(event) => setPosteId((event.value as number | null) ?? null)}
                        showClear
                        className="w-full"
                    />
                    <label htmlFor="poste">Poste <Optional /></label>
                </FloatLabel>
                <FloatLabel>
                    <InputText id="label" value={label} onChange={(event) => setLabel(event.target.value)} className="w-full" />
                    <label htmlFor="label">Libellé <RequiredMark /></label>
                </FloatLabel>
                {/* Montant prévu et dépense réelle côte à côte, pour comparer d'un coup d'œil */}
                <div className="grid grid-cols-2 items-start gap-4">
                    <SignedAmountField id="amount" label="Montant mensuel" value={amount} onChange={setAmount} />
                    {posteHistory && (
                        <FloatLabel>
                            <InputText
                                id="average"
                                value={toMonetaryAmount(-posteHistory.monthlyAverage, { rounded: true })}
                                readOnly
                                tabIndex={-1}
                                className="w-full"
                                disabled
                            />
                            <label htmlFor="average">Moyenne réelle ({history?.monthCount} mois)</label>
                        </FloatLabel>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <InputSwitch inputId="isActive" checked={isActive} onChange={(event) => setIsActive(event.value)} />
                    <label htmlFor="isActive">Actif</label>
                </div>
            </div>
        </AppDialog>
    );
}
