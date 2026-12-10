import type { MouseEvent } from "react";
import { Button, type ButtonProps } from "primereact/button";

/**
 * Boutons des actions répétées de l'application (voir docs/front/DESIGN.md, section Boutons).
 *
 * L'API est volontairement fermée : l'icône, la sévérité et la taille découlent de l'action,
 * ce qui garantit le même rendu partout. Un besoin nouveau s'ajoute ici, pas au point d'appel.
 */
export interface ActionButtonProps {
    onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
    disabled?: boolean;
    loading?: boolean;
    /**
     * Libellé à préciser selon le contexte (ex. « Supprimer la tâche »).
     * Sert d'`aria-label` et d'infobulle, ou de texte avec `showLabel`.
     */
    label?: string;
    /** Affiche le libellé (pieds de dialogue). Par défaut : icône seule. */
    showLabel?: boolean;
    /** Icône de 24px pour les zones serrées ; la zone tactile reste de 40px. */
    dense?: boolean;
}

interface ActionDefinition {
    icon: string;
    label: string;
    severity?: ButtonProps["severity"];
    /** Avec libellé, rendu en bouton texte (action secondaire d'un pied de dialogue). */
    textWhenLabelled?: boolean;
}

/**
 * Appareil capable de survol (souris) : sur écran tactile, une infobulle s'ouvre au tap et reste affichée.
 * Hors navigateur (tests Vitest en environnement Node), on considère le survol possible.
 */
const CAN_HOVER = typeof window === "undefined" || (window.matchMedia?.("(hover: hover)").matches ?? true);

/** Taille unique des boutons icône : 40px. */
const ICON_CLASSNAME = "h-10! w-10!";

/**
 * Visuel 24px, zone tactile étendue à 40px par un pseudo-élément transparent.
 * `!` : PrimeReact injecte `.p-button { overflow: hidden }` hors @layer, ce qui couperait la zone étendue.
 */
const DENSE_CLASSNAME = "h-6! w-6! p-0! overflow-visible! before:absolute before:-inset-2 before:content-['']";

function ActionButton({ definition, label = definition.label, showLabel = false, dense = false, ...props }: ActionButtonProps & { definition: ActionDefinition }) {
    if (showLabel) {
        return (
            <Button
                type="button"
                icon={definition.icon}
                severity={definition.severity}
                text={definition.textWhenLabelled}
                label={label}
                {...props}
            />
        );
    }

    return (
        <Button
            type="button"
            icon={definition.icon}
            severity={definition.severity}
            rounded
            text
            aria-label={label}
            tooltip={CAN_HOVER ? label : undefined}
            tooltipOptions={{ position: "top" }}
            className={dense ? DENSE_CLASSNAME : ICON_CLASSNAME}
            {...props}
        />
    );
}

const EDIT: ActionDefinition = { icon: "pi pi-pencil", label: "Modifier" };
const DELETE: ActionDefinition = { icon: "pi pi-trash", label: "Supprimer", severity: "danger" };
const ADD: ActionDefinition = { icon: "pi pi-plus", label: "Ajouter" };
const CONFIRM: ActionDefinition = { icon: "pi pi-check", label: "Valider" };
const CANCEL: ActionDefinition = { icon: "pi pi-times", label: "Annuler", severity: "secondary", textWhenLabelled: true };

export function EditButton(props: ActionButtonProps) {
    return <ActionButton definition={EDIT} {...props} />;
}

export function DeleteButton(props: ActionButtonProps) {
    return <ActionButton definition={DELETE} {...props} />;
}

export function AddButton(props: ActionButtonProps) {
    return <ActionButton definition={ADD} {...props} />;
}

/** Valide une saisie. En pied de dialogue : `label="Ajouter"` en création, `"Enregistrer"` en édition. */
export function ConfirmButton(props: ActionButtonProps) {
    return <ActionButton definition={CONFIRM} {...props} />;
}

export function CancelButton(props: ActionButtonProps) {
    return <ActionButton definition={CANCEL} {...props} />;
}
