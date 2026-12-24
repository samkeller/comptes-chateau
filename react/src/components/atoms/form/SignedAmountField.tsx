import { FloatLabel } from "primereact/floatlabel";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputNumber } from "primereact/inputnumber";
import { useRef } from "react";
import { describeAmount } from "./amountHint";

interface SignedAmountFieldProps {
    id: string;
    label: string;
    /** Négatif = dépense, positif = recette. */
    value: number;
    onChange: (value: number) => void;
    onBlur?: () => void;
    invalid?: boolean;
    autoFocus?: boolean;
}

const HINT_CLASSNAMES = { debit: "text-error", credit: "text-success" } as const;

/** Aide affichée tant qu'aucun montant n'est saisi : elle occupe la ligne réservée et rappelle la convention de signe. */
const EMPTY_HINT = "Négatif pour une dépense, positif pour une recette.";

/**
 * Montant signé : on tape « -50 » pour une dépense, « 50 » pour une recette.
 * Le bouton ± inverse le signe d'un tap, et la ligne sous le champ confirme le sens saisi.
 */
export default function SignedAmountField({ id, label, value, onChange, onBlur, invalid = false, autoFocus = false }: SignedAmountFieldProps) {
    const hint = describeAmount(value);
    const hintId = `${id}-hint`;
    /**
     * Valeur en cours de frappe : PrimeReact ne remonte `onValueChange` qu'au blur ou sur Entrée,
     * or le bouton ± garde le focus. Sans ça, ± inverserait l'ancienne valeur et écraserait la saisie.
     */
    const typedValueRef = useRef<number | null>(null);

    const commit = (newValue: number) => {
        typedValueRef.current = null;
        onChange(newValue);
    };

    return (
        <div className="flex flex-col gap-1">
            <FloatLabel>
                <IconField iconPosition="right">
                    <InputNumber
                        inputId={id}
                        value={value}
                        onChange={(event) => { typedValueRef.current = event.value; }}
                        onValueChange={(event) => commit(event.value ?? 0)}
                        onBlur={onBlur}
                        mode="currency"
                        currency="EUR"
                        locale="fr-FR"
                        className="w-full"
                        // `w-full` : sans lui, la largeur par défaut de l'input déborde d'une colonne étroite. `!` : le padding de .p-inputtext est injecté hors @layer
                        inputClassName="w-full pr-10!"
                        invalid={invalid}
                        autoFocus={autoFocus}
                        // Repère lu par le dialogue PrimeReact quand il place le focus à l'ouverture
                        data-pc-autofocus={autoFocus}
                        aria-describedby={hintId}
                        inputMode="numeric" // Nécessaire pour téléphone - signe "-"
                    />
                    <InputIcon>
                        <button
                            type="button"
                            aria-label="Inverser le signe"
                            className="relative flex h-4 cursor-pointer items-center text-lg leading-none after:absolute after:-inset-3 after:content-['']"
                            // Garde le focus (et le clavier) sur le champ
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => commit(-(typedValueRef.current ?? value))}
                        >
                            ±
                        </button>
                    </InputIcon>
                </IconField>
                <label htmlFor={id}>{label}</label>
            </FloatLabel>
            {/* Toujours rempli : l'indice change de texte sans décaler les champs suivants */}
            <small id={hintId} aria-live="polite" className={invalid ? "text-error" : hint ? HINT_CLASSNAMES[hint.tone] : "text-muted-color"}>
                {invalid ? `Saisis un montant. ${EMPTY_HINT}` : hint?.text ?? EMPTY_HINT}
            </small>
        </div>
    );
}
