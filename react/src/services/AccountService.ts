import axios from "axios";
import Account from "../interfaces/Account";
import BaseService from "./BaseService";
import LocalStorageUtils from "@/utils/LocalStorageUtils";
import type { AccountDetailDto, AccountDeletionSummary, SaveAccountPayload } from "@chocosous/shared";

class AccountService extends BaseService {

    private localStorageUtils = new LocalStorageUtils();

    getAllAccounts(): Promise<Account[]> {
        if (this.localStorageUtils.getAccounts().length > 0) {
            return Promise.resolve(this.localStorageUtils.getAccounts());
        }

        return this.fetchAccounts();
    }

    async refreshAccounts(): Promise<Account[]> {
        this.localStorageUtils.invalidateAccounts();
        return this.fetchAccounts();
    }

    getDetail(accountId: number): Promise<AccountDetailDto> {
        return axios.get(`${this.apiUrl}/accounts/${accountId}/detail`).then((r) => r.data);
    }

    getDeletionSummary(accountId: number): Promise<AccountDeletionSummary> {
        return axios.get(`${this.apiUrl}/accounts/${accountId}/deletion-summary`).then((r) => r.data);
    }

    create(payload: SaveAccountPayload): Promise<AccountDetailDto> {
        return axios.post(`${this.apiUrl}/accounts`, payload).then((r) => {
            this.localStorageUtils.invalidateAccounts();
            return r.data;
        });
    }

    update(accountId: number, payload: SaveAccountPayload): Promise<AccountDetailDto> {
        return axios.put(`${this.apiUrl}/accounts/${accountId}`, payload).then((r) => {
            this.localStorageUtils.invalidateAccounts();
            return r.data;
        });
    }

    deleteAccount(accountId: number): Promise<void> {
        return axios.delete(`${this.apiUrl}/accounts/${accountId}`).then(() => {
            this.localStorageUtils.invalidateAccounts();
        });
    }

    private fetchAccounts(): Promise<Account[]> {
        return axios.get(`${this.apiUrl}/accounts`).then((response) => {
            const accounts = (response.data as Partial<Account>[]).map((value) => new Account(value));
            this.localStorageUtils.setAccounts(accounts);
            return accounts;
        });
    }
}

export default AccountService;
