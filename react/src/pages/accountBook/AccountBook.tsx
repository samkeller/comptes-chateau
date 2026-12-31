import { useCallback, useEffect, useState } from "react"
import AccountLine from "../../interfaces/AccountLine"
import { DataTable, DataTablePageEvent } from "primereact/datatable"
import { Column, ColumnFilterElementTemplateOptions } from "primereact/column"
import { Card } from "primereact/card"
import { AddButton } from "@/components/atoms/actions/ActionButtons"
import { InputText } from "primereact/inputtext"
import { Calendar, CalendarChangeEvent } from "primereact/calendar"
import AccountLineNatureDropdown from "../../components/atoms/accountLine/AccountLineNatureDropdown";
import AccountLinePosteDropdown from "../../components/atoms/accountLine/AccountLinePosteDropdown";
import { PageTemplate } from "../PageTemplate"
import { ColoredLabel } from "../../components/datatableBodys/ColoredLabel"
import AccountLineService from "../../services/AccountLineService"
import { FilterMatchMode, SortOrder } from "primereact/api"
import { TriStateCheckbox } from 'primereact/tristatecheckbox';
import { Tooltip } from "primereact/tooltip"
import { DataTableLazyState } from "../../services/tableQuery/DataTableQueryCodec"
import { BooleanIcon } from "../../components/datatableBodys/BooleanIcon"
import AccountBookExportButtons from "./AccountBookExportButtons"
import { useAccountId } from "../../hooks/useAccountId"
import AccountBookActionsBody from "./molecules/AccountBookActionsBody"
import { toMonetaryAmount } from "@/utils/NumberUtils"
import { generatePath, Outlet, useNavigate } from "react-router-dom"
import { routePaths } from "@/routes/routePaths"

function DateRangeFilter({ options }: { options: ColumnFilterElementTemplateOptions }) {
    const [localValue, setLocalValue] = useState<Date | Date[] | null>(options.value);

    useEffect(() => { setLocalValue(options.value); }, [options.value]);

    const handleChange = (e: CalendarChangeEvent) => {
        const v = e.value;
        setLocalValue(v as Date | Date[] | null);

        if (Array.isArray(v) && v[0] instanceof Date && v[1] instanceof Date) {
            options.filterApplyCallback(v);
            return;
        }
        if (v instanceof Date) {
            options.filterApplyCallback([v, v]);
            return;
        }
        if (v == null) {
            options.filterApplyCallback(null);
        }
    };

    const handleHide = () => {
        const v = localValue;
        if (Array.isArray(v) && v[0] instanceof Date && !v[1]) {
            const applied: [Date, Date] = [v[0], v[0]];
            setLocalValue(applied);
            options.filterApplyCallback(applied);
        }
    };

    return (
        <Calendar
            value={localValue}
            onChange={handleChange}
            onHide={handleHide}
            selectionMode="range"
            hideOnRangeSelection
            readOnlyInput
            dateFormat="dd/mm/yy"
            placeholder="Du… au…"
            showButtonBar
            className="w-full"
        />
    );
}

function parseAmount(text: string): number | null {
    const normalized = text.replace(/\s/g, "").replace(",", ".");
    if (normalized === "" || normalized === "-") return null;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
}

function formatAmount(value: number | null): string {
    if (value == null) return "";
    return value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

function AmountRangeFilter({ options }: { options: ColumnFilterElementTemplateOptions }) {
    const value = options.value as [number | null, number | null] | null;
    const [minText, setMinText] = useState(() => formatAmount(value?.[0] ?? null));
    const [maxText, setMaxText] = useState(() => formatAmount(value?.[1] ?? null));

    useEffect(() => {
        setMinText(formatAmount(value?.[0] ?? null));
        setMaxText(formatAmount(value?.[1] ?? null));
    }, [value]);

    const apply = useCallback(() => {
        const min = parseAmount(minText);
        const max = parseAmount(maxText);
        options.filterApplyCallback(
            min == null && max == null ? null : [min, max]
        );
    }, [minText, maxText, options]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") apply();
    };

    return (
        <div className="flex gap-1 items-center">
            <InputText
                value={minText}
                onChange={(e) => setMinText(e.target.value)}
                onBlur={apply}
                onKeyDown={handleKeyDown}
                placeholder="Min €"
                className="flex-1 min-w-0"
            />
            <InputText
                value={maxText}
                onChange={(e) => setMaxText(e.target.value)}
                onBlur={apply}
                onKeyDown={handleKeyDown}
                placeholder="Max €"
                className="flex-1 min-w-0"
            />
        </div>
    );
}

const accountLineService = new AccountLineService()

export default function AccountBook() {
    const accountId = useAccountId()
    const navigate = useNavigate()

    const [accountLines, setAccountLines] = useState<AccountLine[]>([])
    const [loading, setLoading] = useState<boolean>(false)
    const [totalRecords, setTotalRecords] = useState<number>(0)

    const [lazyState, setLazyState] = useState<DataTableLazyState>({
        first: 0,
        rows: 50,
        page: 1,
        sortField: 'dateOperation',
        sortOrder: -1, // DESC
        filters: {
            dateValeur: { value: null, matchMode: FilterMatchMode.BETWEEN },
            dateOperation: { value: null, matchMode: FilterMatchMode.BETWEEN },
            label: { value: "", matchMode: FilterMatchMode.CONTAINS },
            'nature.id': { value: null, matchMode: FilterMatchMode.EQUALS },
            'poste.id': { value: null, matchMode: FilterMatchMode.EQUALS },
            amount: { value: null, matchMode: FilterMatchMode.BETWEEN },
            isChecked: { value: null, matchMode: FilterMatchMode.EQUALS }
        }
    });

    const loadAccountLines = useCallback(async () => {
        setLoading(true)
        try {
            const lines = await accountLineService.getAccountLinesLazy(accountId, lazyState)
            setAccountLines(lines.data)
            setTotalRecords(lines.totalRecords)
        } finally {
            setLoading(false)
        }
    }, [accountId, lazyState])

    useEffect(() => {
        // Chargement des lignes à chaque changement de page/filtre (état piloté par l'API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadAccountLines();
    }, [loadAccountLines]);

    const checkedRowFilterTemplate = (options: ColumnFilterElementTemplateOptions) => {
        if (options.value === null) {
            // Erreur limite ? Error react.
            return <></>
        }
        return <TriStateCheckbox value={options.value} onChange={(e) => options.filterApplyCallback(e.value)} />;
    };

    return (
        <PageTemplate pageTitle="Opérations">
            {/* Dialogue d'édition */}
            <Outlet
                context={{ refresh: loadAccountLines }}
            />
            <div className="flex justify-end mb-6">
                <div className="flex flex-wrap justify-end gap-2">
                    <AccountBookExportButtons accountId={accountId} lazyState={lazyState} />
                    <AddButton showLabel label="Ajouter une dépense" onClick={() => navigate(generatePath(routePaths.account.accountBookDialog, {
                        accountId: String(accountId),
                        accountLineId: "new",
                    }))} />
                </div>
            </div>
            <Card>
                <DataTable
                    value={accountLines}
                    lazy
                    loading={loading}

                    // Pagination
                    totalRecords={totalRecords}
                    paginator
                    rowsPerPageOptions={[10, 25, 50, 100]}
                    paginatorClassName="flex-nowrap overflow-x-auto"
                    paginatorTemplate="FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink"
                    currentPageReportTemplate="{first}-{last} sur {totalRecords} opérations"
                    first={lazyState.first}
                    rows={lazyState.rows}
                    onPage={(e: DataTablePageEvent) => setLazyState(prev => ({
                        ...prev,
                        first: e.first,
                        rows: e.rows,
                        page: (e.page ?? 0) + 1
                    }))}
                    // Tri
                    onSort={e => setLazyState(prev => ({
                        ...prev,
                        sortField: e.sortField,
                        sortOrder: e.sortOrder as SortOrder
                    }))}
                    removableSort
                    sortField={lazyState.sortField}
                    sortOrder={lazyState.sortOrder}
                    // Filtres
                    filterDisplay="row"
                    filters={lazyState.filters}
                    onFilter={e => setLazyState(prev => ({
                        ...prev,
                        filters: e.filters
                    }))}

                    // Style
                    size="small"
                >
                    <Column
                        field="dateOperation"
                        dataType="date"
                        header="Date opération"
                        body={(v: AccountLine) => v ? v.displayDateOperation : null}
                        sortable
                        filter
                        showFilterMenu={false}
                        filterElement={(options) => <DateRangeFilter options={options} />}
                        style={{ maxWidth: "200px" }}
                    ></Column>
                    <Column
                        field="dateValeur"
                        dataType="date"
                        header="Date valeur"
                        body={(v: AccountLine) => v ? v.displayDateValeur : null}
                        sortable
                        filter
                        showFilterMenu={false}
                        filterElement={(options) => <DateRangeFilter options={options} />}
                        style={{ maxWidth: "200px" }}
                    ></Column>
                    <Column
                        field="label"
                        dataType="text"
                        header="Opération"
                        sortable
                        filter
                        filterElement={(options: ColumnFilterElementTemplateOptions) => (
                            <InputText
                                value={options.value || ''}
                                onChange={(e) => options.filterApplyCallback(e.target.value)}
                                className="w-full"
                            />
                        )}
                        body={(data: AccountLine) => {
                            return (
                                <div>
                                    {
                                        data.source === "system" && <>
                                            <Tooltip target=".custom-icon-is-system" />
                                            <i
                                                className="pi pi-small pi-cog text-xs text-muted-color mr-1 custom-icon-is-system"
                                                data-pr-tooltip="Générée automatiquement par le système"
                                            />
                                        </>

                                    }
                                    {
                                        data.transferGroupId && <>
                                            <Tooltip target=".custom-icon-is-transfer" />
                                            <i
                                                className="pi pi-small pi-arrows-h text-xs text-info mr-1 custom-icon-is-transfer"
                                                data-pr-tooltip={data.targetAccount ? `Lié à ${data.targetAccount.label}` : "Virement"}
                                            />
                                        </>
                                    }
                                    {data.label}
                                </div>
                            )
                        }}
                    ></Column>
                    <Column
                        field="nature.id"
                        header="Nature"
                        body={(data: AccountLine) => data && data.nature ? <ColoredLabel data={data.nature} /> : null}
                        sortable
                        filter
                        showFilterMenu={false}
                        filterElement={(options: ColumnFilterElementTemplateOptions) => (
                            <AccountLineNatureDropdown
                                value={options.value}
                                onChange={(e) => options.filterApplyCallback(e.value)}
                                showClear
                                showNullOption
                            />
                        )}
                    ></Column>
                    <Column
                        field="poste.id"
                        header="Poste"
                        body={(data: AccountLine) => data && data.poste ? <ColoredLabel data={data.poste} /> : null}
                        sortable
                        filter
                        showFilterMenu={false}
                        filterElement={(options: ColumnFilterElementTemplateOptions) => (
                            <AccountLinePosteDropdown
                                accountId={accountId}
                                value={options.value}
                                onChange={(e) => options.filterApplyCallback(e.value)}
                                showClear
                                showNullOption
                            />
                        )}
                    />
                    <Column
                        field="amount"
                        dataType="numeric"
                        header="Montant"
                        sortable
                        body={(data: AccountLine) => toMonetaryAmount(data.total)}
                        filter
                        showFilterMenu={false}
                        filterElement={(options: ColumnFilterElementTemplateOptions) => <AmountRangeFilter options={options} />}
                        style={{ maxWidth: "240px" }}
                    />
                    <Column
                        field="isChecked"
                        header="Vérif."
                        dataType="boolean"
                        sortable
                        filter
                        filterElement={checkedRowFilterTemplate}
                        body={(data) => <BooleanIcon value={data.isChecked} />}
                    />
                    <Column
                        header="Actions"
                        body={(data: AccountLine) => {
                            return <AccountBookActionsBody
                                data={data}
                                // TODO: Faire quelque chose de plus propre que de recharger toute la table après une suppression ou un duplicata.
                                onDelete={() => loadAccountLines()}
                                onDuplicate={() => loadAccountLines()}
                            />
                        }}
                    />
                </DataTable>
            </Card>
        </PageTemplate>
    )
}

