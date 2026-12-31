import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { useEffect, useState } from 'react';
import { CancelButton, ConfirmButton } from "@/components/atoms/actions/ActionButtons";
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import AccountLineNatureDropdown from "../../../components/atoms/accountLine/AccountLineNatureDropdown";
import AccountLinePosteDropdown from "../../../components/atoms/accountLine/AccountLinePosteDropdown";
import { InputNumber } from 'primereact/inputnumber';
import { InputSwitch } from 'primereact/inputswitch';
import RecurringExpense from '../../../interfaces/RecurringExpense';
import type { RecurringExpenseFrequency } from "@chocosous/shared";
import RecurringExpenseService from '../../../services/RecurringExpenseService';
import { FloatLabel } from 'primereact/floatlabel';
import { Calendar } from 'primereact/calendar';
import { useGlobalToast } from '../../../context/useGlobalToast';
import AccountLineNatureService from '../../../services/AccountLineNatureService';
import AccountLinePosteService from '../../../services/AccountLinePosteService';
import { generatePath, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useAccountId } from '@/hooks/useAccountId';
import RequiredMark from '@/components/atoms/form/RequiredMark';
import Optional from '@/components/atoms/form/Optional';
import { routePaths } from '@/routes/routePaths';

const recurringExpenseService = new RecurringExpenseService();

export default function AddRecurringExpenseDialog() {
    const accountId = useAccountId();
    const navigate = useNavigate();
    const { expenseId } = useParams<{ expenseId: string }>();
    const { refresh } = useOutletContext<{ refresh: () => void }>();

    const [editingExpense, setEditingExpense] = useState<RecurringExpense | null>(null);

    const [label, setLabel] = useState<string>('');
    const [natureId, setNatureId] = useState<number | null>(null);
    const [posteId, setPosteId] = useState<number | null>(null);
    const [solde, setSolde] = useState<number>(0);
    const [isActive, setIsActive] = useState<boolean>(true);
    const [nextOccurrence, setNextOccurrence] = useState<Date>(new Date());
    const [frequency, setFrequency] = useState<RecurringExpenseFrequency>("monthly");


    const [loading, setLoading] = useState(true);
    const showGlobalToast = useGlobalToast();

    useEffect(() => {
        const natureService = new AccountLineNatureService();
        const posteService = new AccountLinePosteService();

        void Promise.all([
            expenseId && expenseId !== "new" ? recurringExpenseService.getRecurringExpense(accountId, parseInt(expenseId, 10)) : Promise.resolve(null),
            natureService.getAllNatures(),
            posteService.getAllAccountPostes(accountId)
        ])
            .then(([expense, naturesData, postesData]) => {
                setEditingExpense(expense);
                setLabel(expense?.label ?? '');
                setSolde(expense?.solde ?? 0);
                setIsActive(expense?.isActive ?? true);
                setNextOccurrence(expense?.nextOccurrence ?? new Date());
                setFrequency(expense?.frequency ?? "monthly");

                if (!expense) {
                    setNatureId(naturesData[0]?.id ?? null);
                    setPosteId(postesData[0]?.id ?? null);
                    return;
                }

                setNatureId(expense.nature?.id ?? null);
                setPosteId(expense.poste?.id ?? null);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [expenseId, accountId]);

    const handleSubmit = () => {
        console.log(label, natureId, posteId, solde, isActive, nextOccurrence, frequency)
        const requiredFieldsFilled = label && natureId && posteId;
        if (!requiredFieldsFilled) {
            const missingFields = [];
            if (!label) missingFields.push('Libellé');
            if (!natureId) missingFields.push('Nature');
            if (!posteId) missingFields.push('Poste');
            showGlobalToast({
                severity: 'warn',
                summary: 'Champs requis manquants',
                detail: `Veuillez remplir tous les champs requis : ${missingFields.join(', ')}.`
            });
            return;
        };

        const expense: Partial<RecurringExpense> = {
            id: editingExpense ? editingExpense.id : 0,
            label,
            natureId,
            posteId,
            solde,
            isActive,
            nextOccurrence,
            frequency
        };

        new RecurringExpenseService()
            .saveAccountRecurringExpense(accountId, expense)
            .then(() => refresh())
            .then(() => {
                showGlobalToast({
                    severity: 'success',
                    summary: editingExpense ? "Dépense récurrente modifiée" : "Dépense récurrente ajoutée",
                    detail: editingExpense ? "La dépense récurrente a été modifiée avec succès." : "La dépense récurrente a été ajoutée avec succès."
                });
                hideDialog();
            })
    };

    const hideDialog = () => navigate(generatePath(routePaths.account.recurringExpenses, { accountId: accountId.toString() }));

    const footer = <div>
        <CancelButton showLabel onClick={hideDialog} />
        <ConfirmButton showLabel label={editingExpense?.id ? "Enregistrer" : "Ajouter"} onClick={handleSubmit} />
    </div>

    if (loading) {
        return <AppDialog visible size="md" header="Chargement..." onHide={hideDialog} backToClose={false}>
            <div>Chargement des options...</div>
        </AppDialog>
    }

    return (
        <AppDialog
            visible
            header={editingExpense?.id ? "Modifier une dépense récurrente" : "Ajouter une dépense récurrente"}
            footer={footer}
            size="md"
            backToClose={false}
            onHide={() => hideDialog()}
        >
            <div className="flex flex-col gap-8 pt-5">
                <FloatLabel>
                    <InputText
                        id="label"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        className='w-full'
                    />
                    <label htmlFor="label">Libellé <RequiredMark /></label>
                </FloatLabel>
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-2">
                    <FloatLabel>
                        <AccountLineNatureDropdown
                            id="nature"
                            value={natureId}
                            onChange={(e) => setNatureId(e.value as number | null)}
                            className='w-full'
                        />
                        <label htmlFor="nature">Nature <RequiredMark /></label>
                    </FloatLabel>
                    <FloatLabel>
                        <AccountLinePosteDropdown
                            id="poste"
                            accountId={accountId}
                            value={posteId}
                            onChange={(e) => setPosteId(e.value as number | null)}
                            className='w-full'
                        />
                        <label htmlFor="poste">Poste <RequiredMark /></label>
                    </FloatLabel>
                </div>
                <div className="flex items-center gap-2">
                    <FloatLabel className="min-w-0 flex-1">
                        <InputNumber
                            id="solde"
                            value={solde}
                            onValueChange={(e) => setSolde(e.value || 0)}
                            mode="currency"
                            currency="EUR"
                            locale="fr-FR"
                            className='w-full'
                            inputClassName="w-full"
                            inputMode="numeric" // Nécessaire pour téléphone - signe "-"
                        />
                        <label htmlFor="solde">Montant <Optional /></label>
                    </FloatLabel>
                    <div className="flex shrink-0 items-center gap-2">
                        <label htmlFor="isActive">Actif <RequiredMark /></label>
                        <InputSwitch id="isActive" checked={isActive} onChange={(e) => setIsActive(e.value)} />
                    </div>
                </div>
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-2">
                    <FloatLabel>
                        <Calendar
                            id='nextOccurrence'
                            dateFormat="dd/mm/yy"
                            value={nextOccurrence}
                            onChange={(e) => e.value && setNextOccurrence(e.value)}
                            className='w-full'
                        />
                        <label htmlFor="nextOccurrence">Première activation <RequiredMark /></label>
                    </FloatLabel>
                    <FloatLabel>
                        <Dropdown id="frequency"
                            value={frequency}
                            options={[
                                { label: "Hebdomadaire", value: "weekly" },
                                { label: "Mensuelle", value: "monthly" },
                                { label: "Trimestrielle", value: "quarterly" },
                                { label: "Annuelle", value: "yearly" }
                            ]}
                            className='w-full'
                            onChange={(e) => setFrequency(e.value as RecurringExpenseFrequency)}
                        />
                        <label htmlFor="frequency">Fréquence <RequiredMark /></label>
                    </FloatLabel>
                </div>
            </div>
        </AppDialog>
    );
}
