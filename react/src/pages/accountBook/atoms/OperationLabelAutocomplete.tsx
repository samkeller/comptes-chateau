import AccountLineRule from "@/interfaces/AccountLineRule";
import { toAccountSuggestions } from "@/utils/accountLineRuleUtils";
import AccountLineCategorizationService from "@/services/AccountLineCategorizationService";
import { AutoComplete, AutoCompleteChangeEvent, AutoCompleteCompleteEvent } from "primereact/autocomplete";
import { FloatLabel } from "primereact/floatlabel";
import { useState } from "react";

interface OperationLabelAutocompleteProps {
    accountId: number;
    operationLabel: string;
    changeLabel: (event: string) => void;
    selectOperation: (operation: AccountLineRule) => void;
}

const accountLineCategorizationService = new AccountLineCategorizationService();

export default function OperationLabelAutocomplete({
    accountId,
    operationLabel,
    changeLabel,
    selectOperation,
}: OperationLabelAutocompleteProps) {
    const [suggestedOperations, setSuggestedOperations] = useState<AccountLineRule[]>([]);

    /** Cherche les suggestions d'opérations correspondant au pattern fourni (LIKE). */
    async function searchOperationsSuggestions(event: AutoCompleteCompleteEvent): Promise<void> {
        const query = event.query.trim().toLowerCase();
        const results = await accountLineCategorizationService.search(query);

        setSuggestedOperations(toAccountSuggestions(results, accountId));
    }

    /** Met à jour le label de l'opération et les informations de poste et nature associées à l'opération suggérée. */
    function changeOperationLabelAutocomplete(event: AutoCompleteChangeEvent<string>): void {
        changeLabel(event.value ?? "");

        // Comparer au libellé affiché : le `pattern` est normalisé sans accents (« Épicerie » → « epicerie »).
        const typedLabel = event.value?.toLowerCase();
        const suggestedOperation = suggestedOperations.find((op) => op.label.toLowerCase() === typedLabel);

        if (suggestedOperation) {
            selectOperation(suggestedOperation);
        }
    }

    return (
        <FloatLabel className="flex-1">
            <AutoComplete
                id="operation"
                value={operationLabel}
                onChange={changeOperationLabelAutocomplete}
                completeMethod={searchOperationsSuggestions} // Autocomplete search method
                suggestions={suggestedOperations.map(v => v.label)} // Suggestions autocomplete
                className="w-full"
                inputClassName="w-full"
            />
            <label htmlFor="operation">Opération</label>
        </FloatLabel>
    )
}
