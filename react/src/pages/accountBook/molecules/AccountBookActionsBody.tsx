import { useGlobalToast } from "@/context/useGlobalToast"
import { useAccountId } from "@/hooks/useAccountId"
import AccountLine from "@/interfaces/AccountLine"
import AccountLineService from "@/services/AccountLineService"
import { DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons"
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation"
import { Button } from "primereact/button"
import { ConfirmDialog } from "primereact/confirmdialog"
import { useState } from "react"
import { generatePath, useNavigate } from "react-router-dom"
import { routePaths } from "@/routes/routePaths"

interface AccountBookActionsBodyProps {
    data: AccountLine,
    onDelete?: (accountLineId: number) => void,
    onDuplicate?: (duplicatedLineId: number) => void,
}

const accountService = new AccountLineService();

export default function AccountBookActionsBody({ data, onDelete, onDuplicate }: AccountBookActionsBodyProps) {
    const accountId = useAccountId()
    const navigate = useNavigate()
    const showGlobalToast = useGlobalToast();

    const [showConfirmDialog, setShowConfirmDialog] = useState(false);

    const isTransfer = Boolean(data.transferGroupId);

    const duplicateLine = () => {
        accountService
            .duplicateLine(accountId, data.id)
            .then((duplicatedLine) => {
                showGlobalToast({
                    severity: 'success',
                    summary: 'Duplication effectuée',
                    detail: isTransfer
                        ? `Le virement a été dupliqué, y compris l'opération liée sur « ${data.targetAccount?.label} ».`
                        : "L'opération a été dupliquée."
                });
                // Ouvre la copie (et non la ligne d'origine) pour que l'édition qui suit porte sur elle.
                navigate(generatePath(routePaths.account.accountBookDialog, {
                    accountId: String(accountId),
                    accountLineId: String(duplicatedLine.id),
                }))
                onDuplicate?.(duplicatedLine.id);
            })
    }

    const confirmLineDeletion = () => {
        accountService
            .deleteAccountingLine(accountId, data.id)
            .then(() => {
                showGlobalToast({
                    severity: 'success',
                    summary: 'Suppression confirmée',
                });
                onDelete?.(data.id);
            });
    }

    return (
        <div className="flex gap-0.5">
            <ConfirmDialog
                {...DELETE_CONFIRMATION}
                visible={showConfirmDialog}
                onHide={() => setShowConfirmDialog(false)}
                message={
                    isTransfer
                        ? `Cette opération est un virement lié au compte « ${data.targetAccount?.label} ». La suppression supprimera aussi l'opération miroir dans ce compte. Confirmer ?`
                        : 'Voulez-vous vraiment supprimer cette opération ?'
                }
                header={isTransfer ? 'Supprimer un virement lié' : 'Supprimer l\'opération'}
                accept={confirmLineDeletion}
            />
            <EditButton
                onClick={() => {
                    navigate(generatePath(routePaths.account.accountBookDialog, {
                        accountId: String(accountId),
                        accountLineId: String(data.id),
                    }))
                }}
            />
            <Button
                className="h-10 w-10"
                icon="pi pi-copy"
                text rounded
                aria-label="Dupliquer"
                tooltip="Dupliquer"
                onClick={() => duplicateLine()}
            />
            <DeleteButton
                onClick={() => setShowConfirmDialog(true)}
            />
        </div>
    )
}