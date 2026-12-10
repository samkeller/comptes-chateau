import type { ConfirmDialogProps } from "primereact/confirmdialog";

/**
 * Réglages communs de toutes les confirmations de suppression (voir docs/front/DESIGN.md, section Dialogues).
 *
 * - Libellés explicites : la locale FR afficherait « Oui / Non ».
 * - Focus sur « Annuler » : un appui sur Entrée ne supprime jamais par accident.
 *
 * @example
 * confirmDialog({ ...DELETE_CONFIRMATION, header: "Supprimer la note", message: "…", accept: remove });
 * <ConfirmDialog {...DELETE_CONFIRMATION} visible={visible} header="…" message="…" accept={remove} onHide={hide} />
 */
export const DELETE_CONFIRMATION = {
    icon: "pi pi-exclamation-triangle",
    acceptLabel: "Supprimer",
    rejectLabel: "Annuler",
    acceptClassName: "p-button-danger",
    defaultFocus: "reject",
} as const satisfies Pick<ConfirmDialogProps, "icon" | "acceptLabel" | "rejectLabel" | "acceptClassName" | "defaultFocus">;
