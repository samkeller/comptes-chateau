import { useCallback, useEffect, useState } from 'react';
import { useGlobalToast } from '@/context/useGlobalToast';
import { PageTemplate } from '../../PageTemplate';
import AccountLineCategorizationDatatable from './organisms/AccountLineCategorizationDatatable';
import AccountLineRule from '@/interfaces/AccountLineRule';
import AccountLineCategorizationService from '../../../services/AccountLineCategorizationService';
import type { UnmappedAccountLineRuleResponse } from '@chocosous/shared';
import CategorizationDojo from './organisms/CategorizationDojo';
import { useAccountId } from '@/hooks/useAccountId';

const accountLineCategorizationService = new AccountLineCategorizationService();

export default function AccountLineCategorization() {
  const accountId = useAccountId();

  const [unmapped, setUnmapped] = useState<UnmappedAccountLineRuleResponse[]>([]);
  const [rules, setRules] = useState<AccountLineRule[]>([]);
  const showGlobalToast = useGlobalToast();

  const loadData = useCallback(async () => {
    const [loadedRules, loadedUnmapped] = await Promise.all([
      accountLineCategorizationService.getAll(accountId),
      accountLineCategorizationService.getAllUnmapped(accountId),
    ]);
    setRules(loadedRules);
    setUnmapped(loadedUnmapped);
  }, [accountId]);

  useEffect(() => {
    // Chargement initial des données de la page (état piloté par l'API).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData])

  const removeFromUnmapped = useCallback((pattern: string, accountId: number) => {
    setUnmapped((previous) => previous.filter((item) => !(item.pattern === pattern && item.account.id === accountId)));
  }, []);

  /**
   * 
   * @param pattern 
   * @param accountId 
   * @param posteId 
   * @param natureId 
   * @returns true si créé, false sinon
   */
  const handleConfirm = async (
    pattern: string,
    accountId: number,
    posteId?: number | null,
    natureId?: number | null,
  ): Promise<boolean> => {
    try {
      const createdRule = await accountLineCategorizationService.create(
        accountId,
        pattern,
        posteId,
        natureId
      );

      setRules((previous) => {
        const next = [...previous, createdRule];
        next.sort((left, right) => left.pattern.localeCompare(right.pattern, 'fr'));
        return next;
      });
      removeFromUnmapped(pattern, accountId);

      showGlobalToast({
        severity: "success",
        detail: "La règle a été ajoutée avec succès.",
      });
      return true;
    } catch (error) {
      showGlobalToast({
        severity: "error",
        detail: "Impossible d'ajouter la règle. Vérifie les informations et réessaie.",
      });
      return false;
    }
  }

  const handleDelete = async (id: number) => {
    const existingRule = rules.find((rule) => rule.id === id);
    setRules((previous) => previous.filter((rule) => rule.id !== id));

    try {
      await accountLineCategorizationService.delete(accountId, id);
      showGlobalToast({ severity: "success", detail: "Règle supprimée." });
    } catch (error) {
      if (existingRule) {
        setRules((previous) => {
          const restored = [...previous, existingRule];
          restored.sort((left, right) => left.pattern.localeCompare(right.pattern, 'fr'));
          return restored;
        });
      }
      showGlobalToast({ severity: "error", detail: "Impossible de supprimer la règle." });
    }
  };

  const handleUpdate = async (
    id: number,
    label: string,
    accountId: number,
    posteId?: number | null,
    natureId?: number | null,
  ): Promise<boolean> => {
    const existingRule = rules.find((rule) => rule.id === id);
    if (!existingRule) {
      return false;
    }

    try {
      const updatedRule = await accountLineCategorizationService.update(
        accountId,
        id,
        label,
        posteId,
        natureId
      );

      setRules((previous) => {
        const next = previous.map((rule) => rule.id === id ? updatedRule : rule);
        next.sort((left, right) => left.pattern.localeCompare(right.pattern, 'fr'));
        return next;
      });

      showGlobalToast({
        severity: "success",
        detail: "Règle mise à jour.",
      });
      return true;
    } catch (error) {
      setRules((previous) => previous.map((rule) => rule.id === id ? existingRule : rule));
      showGlobalToast({
        severity: "error",
        detail: "Impossible de mettre à jour la règle.",
      });
      return false;
    }
  };

  return (
    <PageTemplate
      pageTitle="Catégorisation"
    >
      <div className="flex flex-col gap-4">
        <CategorizationDojo
          unmapped={unmapped}
          onConfirm={handleConfirm}
        />
        <AccountLineCategorizationDatatable
          accountLineRules={rules}
          onDelete={handleDelete}
          onUpdate={handleUpdate}
        />
      </div>

    </PageTemplate>
  );
}
