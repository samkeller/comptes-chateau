import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { useEffect, useState } from "react";
import { CancelButton, ConfirmButton } from "@/components/atoms/actions/ActionButtons";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { FloatLabel } from "primereact/floatlabel";
import { ToggleButton } from "primereact/togglebutton";
import { Message } from "primereact/message";
import AccountLine from "../../interfaces/AccountLine";
import Account from "../../interfaces/Account";
import AccountLineNatureDropdown from "../../components/atoms/accountLine/AccountLineNatureDropdown";
import AccountLinePosteDropdown from "@/components/atoms/accountLine/AccountLinePosteDropdown";
import AccountLineService from "../../services/AccountLineService";
import AccountService from "../../services/AccountService";
import { parseDateToDDMMYYYY, parseDDMMYYYYToDate } from "../../utils/DatesUtils";
import { useGlobalToast } from "../../context/useGlobalToast";
import { useAccountId } from "@/hooks/useAccountId";
import { generatePath, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { routePaths } from "@/routes/routePaths";
import Optional from "@/components/atoms/form/Optional";
import OperationLabelAutocomplete from "./atoms/OperationLabelAutocomplete";
import SignedAmountField from "@/components/atoms/form/SignedAmountField";

const accountService = new AccountService();
const accountLineService = new AccountLineService()

export default function AddAccountLineDialog() {

    const accountId = useAccountId();
    const { accountLineId } = useParams<{ accountLineId: string | "new" }>();
    const isEditing = accountLineId !== undefined && accountLineId !== "new";
    const navigate = useNavigate();
    /**
     * Permet de rafraichir la liste des lignes de compte après l'ajout ou la modification d'une ligne.
     * Cette fonction est fournie par le composant parent via le contexte de l'outlet.
     * Elle est utilisée pour déclencher un rafraichissement de la liste des lignes de compte après l'ajout ou la modification d'une ligne.
     */
    const { refresh } = useOutletContext<{
        refresh: () => Promise<void>;
    }>();

    const [dateOperation, setDateOperation] = useState<string>(parseDateToDDMMYYYY(new Date()));
    const [isChecked, setIsChecked] = useState<boolean>(false);
    const [dateValeur, setDateValeur] = useState<string>("");
    const [operationLabel, setOperationLabel] = useState<string>("");
    const [natureId, setNatureId] = useState<number | null>(null);
    const [posteId, setPosteId] = useState<number | null>(null);
    const [amount, setAmount] = useState<number>(0);
    const [targetAccount, setTargetAccount] = useState<Account | null>(null);
    /** L'erreur de montant n'apparaît qu'une fois le champ quitté ou l'enregistrement tenté. */
    const [amountTouched, setAmountTouched] = useState(false);
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const amountInvalid = amount === 0 && (amountTouched || submitAttempted);

    const [accounts, setAccounts] = useState<Account[]>([]);
    const [loading, setLoading] = useState(true);
    const showGlobalToast = useGlobalToast();

    useEffect(() => {
        const fetchData = async () => {
            // Charge la ligne de compte si un ID est fourni et qu'il n'est pas "new"
            if (isEditing) {
                const line = await accountLineService.getAccountLine(accountId, parseInt(accountLineId));
                setDateOperation(parseDateToDDMMYYYY(line.dateOperation));
                setIsChecked(line.isChecked);
                setDateValeur(line.dateValeur ? parseDateToDDMMYYYY(line.dateValeur) : "");
                setOperationLabel(line.label);
                setNatureId(line.nature?.id ?? null);
                setPosteId(line.poste?.id ?? null);
                setAmount((line.credit || 0) - (line.debit || 0));
                setTargetAccount(line.targetAccount || null);
            }

            // Charge la liste des comptes pour le dropdown
            const accounts = await accountService.getAllAccounts();
            setAccounts(accounts);
            setLoading(false);
        };

        fetchData();
    }, [accountId, accountLineId, isEditing]);

    const targetAccountOptions = accounts
        .filter((a) => a.id !== accountId)
        .map((value) => ({ label: value.label, value }));

    const handleSubmit = () => {
        setSubmitAttempted(true);
        if (!dateOperation || amount === 0) {
            return;
        }

        const accountLine: Partial<AccountLine> = {
            id: isEditing ? parseInt(accountLineId) : 0,
            dateOperation: parseDDMMYYYYToDate(dateOperation),
            isChecked,
            dateValeur: isChecked ? (dateValeur ? parseDDMMYYYYToDate(dateValeur) : new Date()) : null,
            label: operationLabel,
            natureId,
            posteId,
            debit: amount < 0 ? (Math.abs(amount) || 0) : 0,
            credit: amount > 0 ? (amount || 0) : 0,
            targetAccount: targetAccount ?? null,
        };

        accountLineService
            .saveAccountLine(accountId, accountLine)
            .then(() => refresh()) // Rafraichit la liste des lignes de compte après l'ajout ou la modification
            .then(() => {
                showGlobalToast({
                    severity: "success",
                    summary: isEditing ? "Dépense modifiée" : "Dépense ajoutée",
                    detail: isEditing ? "La dépense a été modifiée avec succès." : "La dépense a été ajoutée avec succès."
                });
                navigate(generatePath(routePaths.account.accountBook, {
                    accountId: String(accountId),
                }), {
                    replace: true
                });

            })
    };


    /**
     *  Masque le dialogue d'ajout/modification d'une ligne de compte.
     */
    const hideDialog = () => navigate(-1)

    const footer = (
        <div>
            <CancelButton showLabel onClick={hideDialog} />
            <ConfirmButton showLabel label={isEditing ? "Enregistrer" : "Ajouter"} onClick={handleSubmit} />
        </div>
    );

    if (loading) {
        return (
            <AppDialog visible size="md" header="Chargement..." onHide={hideDialog} backToClose={false}>
                <div>Chargement des options...</div>
            </AppDialog>
        );
    }

    return (
        <AppDialog
            visible
            header={isEditing ? "Modifier une dépense" : "Ajouter une dépense"}
            footer={footer}
            size="md"
            backToClose={false}
            onHide={hideDialog}
        >
            <div className="flex flex-col gap-8 pt-5">
                {isEditing && targetAccount && (
                    <Message
                        severity="info"
                        className="w-full"
                        text={`Virement lié au compte « ${targetAccount.label} » : les montants, dates et le statut de vérification seront répercutés sur l'opération miroir de ce compte. Retirer le compte lié supprimera l'opération miroir.`}
                    />
                )}
                <SignedAmountField
                    id="amount"
                    label="Montant"
                    value={amount}
                    onChange={setAmount}
                    onBlur={() => setAmountTouched(true)}
                    invalid={amountInvalid}
                    autoFocus={!isEditing}
                />
                <OperationLabelAutocomplete
                    accountId={accountId}
                    operationLabel={operationLabel}
                    changeLabel={setOperationLabel}
                    selectOperation={(op) => {
                        setOperationLabel(op.label);
                        // Le poste et la nature de l'opération reprise remplacent ceux saisis, s'ils existent
                        setNatureId((current) => op.natureId ?? current);
                        setPosteId((current) => op.posteId ?? current);
                    }}
                />
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-2">
                    <FloatLabel>
                        <AccountLinePosteDropdown
                            id="poste"
                            accountId={accountId}
                            value={posteId}
                            onChange={(e) => setPosteId(e.value ?? null)}
                            className="w-full"
                            showClear
                        />
                        <label htmlFor="poste">Poste <Optional /></label>
                    </FloatLabel>
                    <FloatLabel>
                        <AccountLineNatureDropdown
                            id="nature"
                            value={natureId}
                            onChange={(e) => setNatureId(e.value ?? null)}
                            className="w-full"
                            showClear
                        />
                        <label htmlFor="nature">Nature <Optional /></label>
                    </FloatLabel>
                </div>
                <FloatLabel>
                    <Calendar
                        id="dateOperation"
                        value={dateOperation ? parseDDMMYYYYToDate(dateOperation) : null}
                        onChange={(e) => e.value && setDateOperation(parseDateToDDMMYYYY(e.value))}
                        dateFormat="dd/mm/yy"
                        className="w-full"
                    />
                    <label htmlFor="dateOperation">Date d'opération</label>
                </FloatLabel>
                <div className="flex items-center gap-2">
                    <ToggleButton
                        onIcon="pi pi-check"
                        offIcon="pi pi-times"
                        onLabel="Vérifié"
                        offLabel="Non vérifié"
                        checked={isChecked}
                        onChange={(event) => {
                            setIsChecked(event.value);
                            if (event.value) {
                                if (!dateValeur) {
                                    setDateValeur(parseDateToDDMMYYYY(new Date()));
                                }
                                return;
                            }

                            setDateValeur("");
                        }}
                    />
                    <FloatLabel className="flex-1">
                        <Calendar
                            id="dateValeur"
                            value={dateValeur ? parseDDMMYYYYToDate(dateValeur) : null}
                            onChange={(e) => e.value && setDateValeur(parseDateToDDMMYYYY(e.value))}
                            dateFormat="dd/mm/yy"
                            className="w-full"
                            disabled={!isChecked}
                        />
                        <label htmlFor="dateValeur">Date de valeur</label>
                    </FloatLabel>
                </div>
                <FloatLabel>
                    <Dropdown
                        id="targetAccount"
                        value={targetAccount}
                        options={targetAccountOptions}
                        onChange={(e) => setTargetAccount(e.value ?? null)}
                        placeholder="Aucun"
                        className="w-full"
                        dataKey="id"
                        showClear
                    />
                    <label htmlFor="targetAccount">Compte lié <Optional /></label>
                </FloatLabel>
            </div>
        </AppDialog>
    );
}
