import { useCallback, useEffect, useState } from "react";
import RecurringExpense from "../../../interfaces/RecurringExpense";
import RecurringExpenseService from "../../../services/RecurringExpenseService";
import { Button } from "primereact/button";
import { AddButton, EditButton } from "@/components/atoms/actions/ActionButtons";
import { BooleanIcon } from "@/components/datatableBodys/BooleanIcon";
import { DataTable, type SortOrder } from "primereact/datatable";
import { useResponsiveDataTable } from "@/components/atoms/primereact/datatable/useResponsiveDataTable";
import { Column } from "primereact/column";
import { ColoredLabel } from "../../../components/datatableBodys/ColoredLabel";
import { Message } from "primereact/message";
import { formatDistanceToNow } from "@/utils/DatesUtils";
import { Tooltip } from "primereact/tooltip";
import { ConfirmPopup, confirmPopup } from "primereact/confirmpopup";
import { useGlobalToast } from "@/context/useGlobalToast";
import JobService from "@/services/JobService";
import { Outlet, useNavigate } from "react-router-dom";
import { useAccountId } from "@/hooks/useAccountId";
import { useScreen } from "@/hooks/useScreen";

export default function RecurringExpenses() {
    const responsiveTableProps = useResponsiveDataTable<RecurringExpense[]>();
    const accountId = useAccountId();
    const navigate = useNavigate();
    const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([])
    const { isMobile } = useScreen();
    const [labelSortOrder, setLabelSortOrder] = useState<SortOrder>(null);
    const showGlobalToast = useGlobalToast();
    const recurringExpenseService = new RecurringExpenseService();
    const jobService = new JobService()

    const loadRecurringExpenses = useCallback(async () => {
        const expenses = await recurringExpenseService.getAccountRecurringExpenses(accountId)
        setRecurringExpenses(expenses)
    }, [accountId])

    useEffect(() => {
        // Chargement des dépenses récurrentes du compte (état piloté par l'API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadRecurringExpenses()
    }, [loadRecurringExpenses])

    const handleSkip = (event: React.MouseEvent, expense: RecurringExpense) => {
        confirmPopup({
            target: event.currentTarget as HTMLElement,
            message: `Sauter la prochaine occurrence de « ${expense.label} » ?`,
            icon: 'pi pi-forward',
            acceptLabel: 'Sauter',
            rejectLabel: 'Annuler',
            accept: () => {
                recurringExpenseService.skipNextOccurrence(accountId, expense.id).then(() => {
                    loadRecurringExpenses();
                    showGlobalToast({
                        severity: 'success',
                        summary: 'Occurrence sautée',
                        detail: `La prochaine occurrence de « ${expense.label} » a été avancée.`
                    });
                }).catch(() => {
                    showGlobalToast({
                        severity: 'error',
                        summary: 'Erreur',
                        detail: `Impossible de sauter l'occurrence de « ${expense.label} ».`
                    });
                });
            }
        });
    };

    const actionsBody = (data: RecurringExpense) => {
        if (!data) return null
        return (
            <div className="flex">
                <Button
                    icon="pi pi-forward"
                    text rounded
                    severity="warning"
                    tooltip="Sauter la prochaine occurrence"
                    tooltipOptions={{ position: "left" }}
                    disabled={!data.isActive}
                    onClick={(e) => handleSkip(e, data)}
                />
                <EditButton onClick={() => navigate(`${data.id}`)} />
            </div>
        )
    }

    const getFrequencyLabel = (frequency: RecurringExpense['frequency']) => {
        switch (frequency) {
            case 'weekly':
                return 'Hebdomadaire'
            case 'monthly':
                return 'Mensuelle'
            case 'quarterly':
                return 'Trimestrielle'
            case 'yearly':
                return 'Annuelle'
            default:
                return frequency
        }
    }

    return (
        <>
            <Outlet context={{ refresh: loadRecurringExpenses }} />
            <div className="flex-1">
                <Message text="Les dépenses récurrentes sont automatiquement ajoutées comme opérations à une fréquence donnée." className="mb-2" />
                <div className="flex justify-end mb-6 gap-4">
                    <AddButton showLabel onClick={() => navigate('new')} />
                    <Button
                        severity="danger" icon="pi pi-server"
                        text rounded
                        aria-label="Déclencher manuellement les crons"
                        tooltip="⚠️ Déclencher manuellement les crons"
                        tooltipOptions={{ position: "left" }}
                        onClick={(event) => {
                            confirmPopup({
                                target: event.currentTarget,
                                message: 'Êtes-vous sûr de déclencher manuellement le script cron ?',
                                icon: 'pi pi-info-circle',
                                defaultFocus: 'reject',
                                acceptClassName: 'p-button-danger',
                                accept: () => {
                                    jobService.runRecurringExpenses().then((jobResponse) => {
                                        loadRecurringExpenses();
                                        showGlobalToast({
                                            severity: 'success',
                                            summary: `Script cron exécuté avec succès`,
                                            detail: `Lignes comptables créées : ${jobResponse.processedCount}`
                                        })
                                    })
                                }
                            })
                        }} />
                        <ConfirmPopup />
                </div>
                {/* Les cartes mobiles n'ont pas d'en-tête de colonne pour trier */}
                {isMobile && recurringExpenses.length > 1 && (
                    <div className="mb-3">
                        <Button
                            text
                            icon={labelSortOrder === 1 ? "pi pi-sort-alpha-down-alt" : "pi pi-sort-alpha-down"}
                            label={labelSortOrder === 1 ? "Trier de Z à A" : "Trier de A à Z"}
                            onClick={() => setLabelSortOrder((current) => current === 1 ? -1 : 1)}
                        />
                    </div>
                )}
                <DataTable<Array<RecurringExpense>>
                    value={recurringExpenses}
                    size="small"
                    sortField="label"
                    sortOrder={labelSortOrder}
                    onSort={(event) => setLabelSortOrder(event.sortOrder)}
                    {...responsiveTableProps}
                >
                    <Column
                        field="label"
                        header="Libellé"
                        sortable
                    />
                    <Column
                        field="nature.label"
                        header="Types"
                        body={(v: RecurringExpense) => {
                            return <div>
                                {v.nature ? <ColoredLabel data={v.nature} /> : null}
                                {v.poste ? <ColoredLabel data={v.poste} /> : null}
                            </div>
                        }}
                    />
                    <Column
                        field="solde"
                        header="Montant"
                        body={(v: RecurringExpense) => v.solde.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                    />
                    <Column
                        field="isActive"
                        header="Actif"
                        body={(v: RecurringExpense) => <BooleanIcon value={v.isActive} />}
                    />
                    <Column
                        field="frequency"
                        header="Fréquence"
                        body={(v: RecurringExpense) => getFrequencyLabel(v.frequency)}
                    />
                    <Column
                        field="nextOccurrence"
                        header="Prochaine activation"
                        body={(v: RecurringExpense) => {
                            const frequencyLabel = getFrequencyLabel(v.frequency);
                            const customId = `custom-label-next-occurence-${v.id}`;
                            return (
                                v.nextOccurrence && <>
                                    <Tooltip target={`.${customId}`} />
                                    <span
                                        className={`${customId} ${!v.isActive && "line-through"}`}
                                        data-pr-tooltip={`${v.nextOccurrence.toLocaleDateString('fr-FR')} (${frequencyLabel.toLowerCase()}) ${v.isActive ? '' : '(Inactif)'}`}
                                    >
                                        {v.nextOccurrence && formatDistanceToNow(v.nextOccurrence)}
                                    </span>
                                </>
                            )
                        }}
                    />
                    <Column
                        header="Actions"
                        body={actionsBody}
                        style={{ width: '7rem' }}
                    />
                </DataTable>
            </div>
        </>
    );
}
