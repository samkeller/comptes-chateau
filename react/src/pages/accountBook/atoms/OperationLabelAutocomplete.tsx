import AccountLineRule from "@/interfaces/AccountLineRule";
import { toAccountSuggestions } from "@/utils/accountLineRuleUtils";
import AccountLineCategorizationService from "@/services/AccountLineCategorizationService";
import { AutoComplete, AutoCompleteChangeEvent, AutoCompleteCompleteEvent } from "primereact/autocomplete";
import { FloatLabel } from "primereact/floatlabel";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { useState } from "react";

interface OperationLabelAutocompleteProps {
    accountId: number;
    operationLabel: string;
    changeLabel: (event: string) => void;
    selectOperation: (operation: AccountLineRule) => void;
    /** Libellé du relevé bancaire : affiche un bouton pour le reprendre tel quel. */
    bankLabel?: string;
}

const accountLineCategorizationService = new AccountLineCategorizationService();

export default function OperationLabelAutocomplete({
    accountId,
    operationLabel,
    changeLabel,
    selectOperation,
    bankLabel,
}: OperationLabelAutocompleteProps) {
    const [suggestedOperations, setSuggestedOperations] = useState<AccountLineRule[]>([]);

    /** Cherche les suggestions d'opérations correspondant au pattern fourni (LIKE). */
    async function searchOperationsSuggestions(event: AutoCompleteCompleteEvent): Promise<void> {
        const query = event.query.trim().toLowerCase();
        const results = await accountLineCategorizationService.search(query, accountId);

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

    const autocomplete = (
        <AutoComplete
            id="operation"
            value={operationLabel}
            onChange={changeOperationLabelAutocomplete}
            completeMethod={searchOperationsSuggestions} // Autocomplete search method
            suggestions={suggestedOperations.map(v => v.label)} // Suggestions autocomplete
            className="w-full"
            // `!` : le padding de .p-inputtext est injecté hors @layer
            inputClassName={bankLabel ? "w-full pr-10!" : "w-full"}
        />
    );

    return (
        <FloatLabel className="flex-1">
            {/* IconField n'accepte pas d'enfant conditionnel (`null`) : il n'enveloppe le champ qu'avec le bouton. */}
            {bankLabel ? (
                <IconField iconPosition="right">
                    {autocomplete}
                    <InputIcon>
                        <button
                            type="button"
                            aria-label="Reprendre le libellé du relevé"
                            title="Reprendre le libellé du relevé"
                            className="relative flex h-4 cursor-pointer items-center leading-none after:absolute after:-inset-3 after:content-['']"
                            // Garde le focus (et le clavier) sur le champ
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => changeLabel(bankLabel)}
                        >
                            <i className="pi pi-sparkles" />
                        </button>
                    </InputIcon>
                </IconField>
            ) : autocomplete}
            <label htmlFor="operation">Opération</label>
        </FloatLabel>
    )
}
