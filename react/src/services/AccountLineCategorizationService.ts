import axios from 'axios';
import BaseService from './BaseService';
import AccountLineRule from '@/interfaces/AccountLineRule';
import type { SaveAccountLineRuleRequest, SearchAccountLineRulePatternRequest, UnmappedAccountLineRuleResponse } from '@chocosous/shared';

export default class AccountLineCategorizationService extends BaseService {
  private accountUrl(accountId: number) {
    return `${this.apiUrl}/accounts/${accountId}/categorization`;
  }

  getAll(accountId: number): Promise<AccountLineRule[]> {
    return axios.get(this.accountUrl(accountId)).then(r => r.data);
  }

  search(pattern: string, accountId: number): Promise<AccountLineRule[]> {
    const payload: SearchAccountLineRulePatternRequest = { pattern };
    return axios.post(`${this.accountUrl(accountId)}/search`, payload).then(r => r.data);
  }

  create(
    accountId: number,
    label: string,
    posteId?: number | null,
    natureId?: number | null
  ) {
    const payload: SaveAccountLineRuleRequest = {
      label,
      accountId,
      posteId,
      natureId
    };

    return axios.post(this.accountUrl(accountId), payload).then(r => r.data);
  }

  update(
    accountId: number,
    id: number,
    label: string,
    posteId?: number | null,
    natureId?: number | null
  ) {
    const payload: SaveAccountLineRuleRequest = {
      label,
      accountId,
      posteId,
      natureId
    };
    return axios.put(`${this.accountUrl(accountId)}/${id}`, payload).then(r => r.data);
  }

  delete(accountId: number, id: number) {
    return axios.delete(`${this.accountUrl(accountId)}/${id}`);
  }

  getAllUnmapped(accountId: number): Promise<UnmappedAccountLineRuleResponse[]> {
    return axios.get(`${this.accountUrl(accountId)}/unmapped`).then(r => r.data as UnmappedAccountLineRuleResponse[]);
  }
}
