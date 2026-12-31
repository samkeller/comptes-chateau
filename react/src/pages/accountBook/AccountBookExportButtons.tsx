import { useMemo, useState } from "react";
import { SplitButton } from "primereact/splitbutton";
import type { MenuItem } from "primereact/menuitem";
import AccountLineService from "../../services/AccountLineService";
import { parseDateToDDMMYYYY } from "../../utils/DatesUtils";
import { useGlobalToast } from "../../context/useGlobalToast";
import AccountLine from "../../interfaces/AccountLine";
import { exportToCsv, ExportRow } from "../../utils/ExportUtils";
import { type DataTableLazyState } from "../../services/tableQuery/DataTableQueryCodec";

interface AccountBookExportButtonsProps {
    accountId: number;
    lazyState: DataTableLazyState;
}

const emptyLazyState: DataTableLazyState = {
    first: 0,
    rows: 0,
    page: 1,
    sortField: "dateOperation",
    sortOrder: -1,
    filters: {},
};

export default function AccountBookExportButtons({ accountId, lazyState }: AccountBookExportButtonsProps) {
    const [accountingService] = useState(new AccountLineService());
    const [isLoading, setIsLoading] = useState(false);
    const showGlobalToast = useGlobalToast();

    function getExportRows(lines: AccountLine[]): ExportRow[] {
        return lines.map((line) => ({
            "Date opération": line.dateOperation ? parseDateToDDMMYYYY(line.dateOperation) : null,
            "Date valeur": line.dateValeur ? parseDateToDDMMYYYY(line.dateValeur) : null,
            "Libellé": line.label,
            "Nature": line.nature?.label ?? "",
            "Poste": line.poste?.label ?? "",
            "Montant": line.total,
            "Vérifiée": line.isChecked,
            "Hors compte": line.isHorsCompte,
            "Source": line.source ?? ""
        }));
    }

    const doExport = (state: DataTableLazyState, filename: string) => {
        setIsLoading(true);
        accountingService
            .getAllAccountLinesForExport(accountId, state)
            .then((lines) => {
                const rows = getExportRows(lines);
                exportToCsv(filename, rows);

                showGlobalToast({
                    severity: "success",
                    summary: "Export CSV prêt",
                    detail: `${lines.length} opération(s) exportée(s).`
                });
            })
            .finally(() => {
                setIsLoading(false);
            });
    };

    const secondaryItems: MenuItem[] = useMemo(() => [
        {
            label: "Tout exporter (sans filtres)",
            icon: "pi pi-list",
            command: () => doExport(emptyLazyState, "operations-complet"),
        },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [accountId]);

    return (
        <SplitButton
            label="Exporter"
            icon="pi pi-download"
            outlined
            severity="secondary"
            onClick={() => doExport(lazyState, "operations")}
            model={secondaryItems}
            loading={isLoading}
            disabled={isLoading}
        />
    );
}