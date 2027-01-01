import { useCallback, useEffect, useState } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import { DeleteButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { useGlobalToast } from "@/context/useGlobalToast";
import AccountService from "@/services/AccountService";
import AccountFormDialog from "./AccountFormDialog";
import AccountDeleteDialog from "./AccountDeleteDialog";

const accountService = new AccountService();

interface AccountRow {
    id: number;
    label: string;
    bank: string | null;
    membersCount: number;
}

export default function AccountSetupCard() {
    const responsiveTableProps = useResponsiveDataTable<AccountRow[]>();
    const showToast = useGlobalToast();

    const [rows, setRows] = useState<AccountRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [formAccountId, setFormAccountId] = useState<number | null | "new">(null);
    const [deleteAccountId, setDeleteAccountId] = useState<number | null>(null);

    const loadAccounts = useCallback(async () => {
        setLoading(true);
        try {
            const accounts = await accountService.refreshAccounts();
            const details = await Promise.all(accounts.map((a) => accountService.getDetail(a.id)));
            setRows(details.map((d) => ({
                id: d.id,
                label: d.label,
                bank: d.bank,
                membersCount: d.members.length,
            })));
        } catch {
            showToast({ severity: "error", summary: "Erreur", detail: "Impossible de charger les comptes." });
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => { void loadAccounts(); }, [loadAccounts]);

    const handleSaved = () => {
        setFormAccountId(null);
        showToast({ severity: "success", summary: formAccountId === "new" ? "Compte créé" : "Compte mis à jour" });
        void loadAccounts();
    };

    const handleDeleted = () => {
        setDeleteAccountId(null);
        showToast({ severity: "success", summary: "Compte supprimé" });
        void loadAccounts();
    };

    return (
        <>
            <div className="mb-4 flex items-center justify-between">
                <p className="m-0 text-muted-color">
                    Créez, modifiez ou supprimez vos comptes bancaires.
                </p>
                <Button
                    label="Nouveau compte"
                    icon="pi pi-plus"
                    size="small"
                    onClick={() => setFormAccountId("new")}
                />
            </div>

            <DataTable
                value={rows}
                loading={loading}
                size="small"
                dataKey="id"
                emptyMessage="Aucun compte"
                {...responsiveTableProps}
            >
                <Column header="Nom" field="label" />
                <Column
                    header="Banque"
                    body={(row: AccountRow) => row.bank || <span className="text-muted-color">—</span>}
                />
                <Column
                    header="Membres"
                    body={(row: AccountRow) => (
                        <Tag value={String(row.membersCount)} severity={row.membersCount > 1 ? "info" : undefined} />
                    )}
                    style={{ width: "8rem" }}
                />
                <Column
                    header="Actions"
                    body={(row: AccountRow) => (
                        <div className="flex gap-1">
                            <EditButton onClick={() => setFormAccountId(row.id)} />
                            <DeleteButton onClick={() => setDeleteAccountId(row.id)} />
                        </div>
                    )}
                    style={{ width: "8rem" }}
                />
            </DataTable>

            {formAccountId !== null && (
                <AccountFormDialog
                    accountId={formAccountId === "new" ? null : formAccountId}
                    onSaved={handleSaved}
                    onHide={() => setFormAccountId(null)}
                />
            )}

            {deleteAccountId !== null && (
                <AccountDeleteDialog
                    accountId={deleteAccountId}
                    onDeleted={handleDeleted}
                    onHide={() => setDeleteAccountId(null)}
                />
            )}
        </>
    );
}
