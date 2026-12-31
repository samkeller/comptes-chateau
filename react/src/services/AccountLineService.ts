import axios from "axios"
import AccountLine from "../interfaces/AccountLine"
import { formatApiDate } from "../utils/DatesUtils"
import BaseService from "./BaseService"
import DataTableQueryCodec, { type DataTableLazyState } from "./tableQuery/DataTableQueryCodec"
import { OperationBatchCheckInput, OperationBatchCheckSchema } from "@chocosous/shared"

export interface LazyLoadResponse {
    data: AccountLine[];
    totalRecords: number;
}
class AccountLineService extends BaseService {

    /**
     * Fetch account lines for a specific account with lazy loading.
     * @param accountId - The account ID
     * @param lazyState - Pagination, sorting, filtering state
     */
    getAccountLinesLazy(accountId: number, lazyState: DataTableLazyState): Promise<LazyLoadResponse> {
        const requestParams = DataTableQueryCodec.toQueryParams(lazyState).toString();

        return axios.get(`${this.apiUrl}/accounts/${accountId}/operations/lazy?${requestParams}`).then(response => {
            return {
                data: response.data.data.map((v: Partial<AccountLine>) => new AccountLine(v)),
                totalRecords: response.data.totalRecords
            };
        });
    }

    /**
     * Save (create or update) an account line for a specific account.
     * @param accountId - The account ID
     * @param accountLine - The account line data to save
     * @param banquePostaleExternalId - Opération du relevé bancaire à rattacher à la ligne
     */
    saveAccountLine(accountId: number, accountLine: Partial<AccountLine>, banquePostaleExternalId?: string): Promise<AccountLine> {
        const { account: _account, targetAccount, ...rest } = accountLine;
        const dataToSend = {
            ...rest,
            dateOperation: rest.dateOperation ? formatApiDate(rest.dateOperation) : null,
            dateValeur: rest.dateValeur ? formatApiDate(rest.dateValeur) : null,
            targetAccount: targetAccount !== undefined
                ? (targetAccount ? { id: targetAccount.id } : null)
                : undefined,
            banquePostaleExternalId,
        }

        if (rest.id) {
            return axios.put(`${this.apiUrl}/accounts/${accountId}/operations/${rest.id}`, dataToSend).then(response => {
                return new AccountLine(response.data)
            })
        }

        return axios.post(`${this.apiUrl}/accounts/${accountId}/operations`, dataToSend).then(response => {
            return new AccountLine(response.data)
        })
    }

    /**
     * Batch check operations for a specific account.
     * @param accountId - The account ID
     * @param checks - Array of checks to perform
     */
    checkBatch(accountId: number, checks: OperationBatchCheckInput): Promise<number> {
        // Zod valide ET transforme automatiquement tes Dates en strings
        const payload = OperationBatchCheckSchema.parse(checks);

        return axios.post(`${this.apiUrl}/accounts/${accountId}/operations/check-batch`, payload).then((response) => response.data.updatedCount);
    }

    /**
     * Get all unchecked lines for a specific account.
     * @param accountId - The account ID
     */
    getAllUncheckedLines(accountId: number): Promise<AccountLine[]> {
        return axios.get(`${this.apiUrl}/accounts/${accountId}/operations/unchecked`).then((response) => {
            return response.data.map((v: Partial<AccountLine>) => new AccountLine(v));
        });
    }

    /**
     * Get account lines for export, filtered and sorted like the lazy view (without pagination).
     * @param accountId - The account ID
     * @param lazyState - Current table state (filters + sort)
     */
    getAllAccountLinesForExport(accountId: number, lazyState: DataTableLazyState): Promise<AccountLine[]> {
        const requestParams = DataTableQueryCodec.toQueryParams(lazyState, { includePagination: false }).toString();
        const qs = requestParams ? `?${requestParams}` : "";
        return axios.get(`${this.apiUrl}/accounts/${accountId}/operations/export${qs}`).then((response) => {
            return response.data.map((value: Partial<AccountLine>) => new AccountLine(value));
        });
    }

    /**
     * Récupères une ligne de compte spécifique pour un compte donné.
     * @param accountId - L'ID du compte
     * @param accountLineId - L'ID de la ligne de compte
     */
    getAccountLine(accountId: number, accountLineId: number): Promise<AccountLine> {
        return axios.get(`${this.apiUrl}/accounts/${accountId}/operations/${accountLineId}`)
            .then((response) => new AccountLine(response.data))
    }

    /**
     * Delete an account line for a specific account.
     * @param accountId 
     * @param accountLineId 
     * @returns 
     */
    deleteAccountingLine(accountId: number, accountLineId: number): Promise<void> {
        return axios.delete(`${this.apiUrl}/accounts/${accountId}/operations/${accountLineId}`)
    }

    /**
     * Duplicate an account line for a specific account.
     * @param accountId 
     * @param accountLineId 
     */
    duplicateLine(accountId: number, accountLineId: number): Promise<AccountLine> {
        return axios.post(`${this.apiUrl}/accounts/${accountId}/operations/${accountLineId}/duplicate`).then((response) => {
            return new AccountLine(response.data);
        });
    }
}

export default AccountLineService