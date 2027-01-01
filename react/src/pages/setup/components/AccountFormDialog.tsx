import { useEffect, useState } from "react";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Calendar } from "primereact/calendar";
import { FloatLabel } from "primereact/floatlabel";
import { Divider } from "primereact/divider";
import { ProgressSpinner } from "primereact/progressspinner";
import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { CancelButton, ConfirmButton } from "@/components/atoms/actions/ActionButtons";
import UserMultiSelect from "@/components/form/UserMultiSelect";
import { useGlobalToast } from "@/context/useGlobalToast";
import AccountService from "@/services/AccountService";
import UserService from "@/services/UserService";
import type { SaveAccountPayload } from "@chocosous/shared";
import { User } from "@/interfaces/core/User";
import { parseDDMMYYYYToDate, parseDateToDDMMYYYY } from "@/utils/DatesUtils";

const accountService = new AccountService();
const userService = new UserService();

interface Props {
    accountId: number | null;
    onSaved: () => void;
    onHide: () => void;
}

export default function AccountFormDialog({ accountId, onSaved, onHide }: Props) {
    const isNew = accountId === null;
    const showToast = useGlobalToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [allUsers, setAllUsers] = useState<User[]>([]);

    const [label, setLabel] = useState("");
    const [bank, setBank] = useState("");
    const [baseLineAmount, setBaseLineAmount] = useState<number>(0);
    const [baseLineDate, setBaseLineDate] = useState<string>(parseDateToDDMMYYYY(new Date()));
    const [memberUserIds, setMemberUserIds] = useState<number[]>([]);

    useEffect(() => {
        const load = async () => {
            const users = await userService.getAllUsers();
            setAllUsers(users);

            if (!isNew) {
                const detail = await accountService.getDetail(accountId);
                setLabel(detail.label);
                setBank(detail.bank ?? "");
                setBaseLineAmount(detail.baseLineAmount);
                const [y, m, d] = detail.baseLineEffectiveDate.split("-");
                setBaseLineDate(`${d}/${m}/${y}`);
                setMemberUserIds(detail.members.map((m) => m.userId));
            } else {
                const me = await userService.me();
                setMemberUserIds([me.id]);
            }
            setLoading(false);
        };
        void load();
    }, [accountId, isNew]);

    const handleSubmit = async () => {
        if (!label.trim()) {
            showToast({ severity: "error", summary: "Validation", detail: "Le nom du compte est obligatoire." });
            return;
        }
        if (memberUserIds.length === 0) {
            showToast({ severity: "error", summary: "Validation", detail: "Au moins un membre est requis." });
            return;
        }

        setSaving(true);
        try {
            const [dd, mm, yyyy] = baseLineDate.split("/");
            const payload: SaveAccountPayload = {
                label: label.trim(),
                bank: bank.trim() || null,
                baseLineAmount,
                baseLineEffectiveDate: `${yyyy}-${mm}-${dd}`,
                memberUserIds,
            };

            if (isNew) {
                await accountService.create(payload);
            } else {
                await accountService.update(accountId, payload);
            }
            onSaved();
        } catch {
            // L'intercepteur HTTP affiche déjà le toast d'erreur
        } finally {
            setSaving(false);
        }
    };

    const footer = (
        <div className="flex justify-end gap-2">
            <CancelButton label="Annuler" showLabel onClick={onHide} />
            <ConfirmButton
                label={isNew ? "Créer" : "Enregistrer"}
                showLabel
                loading={saving}
                onClick={handleSubmit}
            />
        </div>
    );

    return (
        <AppDialog
            size="md"
            visible
            header={isNew ? "Nouveau compte" : "Modifier le compte"}
            footer={footer}
            onHide={onHide}
        >
            {loading ? (
                <div className="flex justify-center p-8">
                    <ProgressSpinner />
                </div>
            ) : (
                <div className="flex flex-col gap-6 pt-2">
                    <FloatLabel>
                        <InputText
                            id="account-label"
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            className="w-full"
                            autoFocus
                        />
                        <label htmlFor="account-label">Nom du compte *</label>
                    </FloatLabel>

                    <FloatLabel>
                        <InputText
                            id="account-bank"
                            value={bank}
                            onChange={(e) => setBank(e.target.value)}
                            className="w-full"
                        />
                        <label htmlFor="account-bank">Banque</label>
                    </FloatLabel>

                    <FloatLabel>
                        <UserMultiSelect
                            inputId="account-members"
                            users={allUsers}
                            selectedUserIds={memberUserIds}
                            onChange={setMemberUserIds}
                            className="w-full"
                        />
                        <label htmlFor="account-members">Membres *</label>
                    </FloatLabel>

                    <Divider align="left">
                        <span className="text-sm text-muted-color">Référence comptable · facultatif</span>
                    </Divider>

                    <p className="-mt-4 mb-0 text-sm text-muted-color">
                        Point de départ pour le calcul du solde. Par défaut : 0 € à la date du jour.
                    </p>

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <FloatLabel>
                            <InputNumber
                                inputId="account-baseline-amount"
                                value={baseLineAmount}
                                onValueChange={(e) => setBaseLineAmount(e.value ?? 0)}
                                mode="currency"
                                currency="EUR"
                                locale="fr-FR"
                                className="w-full"
                            />
                            <label htmlFor="account-baseline-amount">Solde initial</label>
                        </FloatLabel>

                        <FloatLabel>
                            <Calendar
                                inputId="account-baseline-date"
                                value={parseDDMMYYYYToDate(baseLineDate)}
                                onChange={(e) => {
                                    if (e.value) setBaseLineDate(parseDateToDDMMYYYY(e.value));
                                }}
                                dateFormat="dd/mm/yy"
                                className="w-full"
                            />
                            <label htmlFor="account-baseline-date">Date de début</label>
                        </FloatLabel>
                    </div>
                </div>
            )}
        </AppDialog>
    );
}
