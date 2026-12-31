import { Dialog, type DialogProps } from "primereact/dialog";
import { classNames } from "primereact/utils";
import { useBackToClose } from "@/hooks/useBackToClose";
import { useScreen } from "@/hooks/useScreen";

/**
 * Gabarits de dialogue de l'application.
 *
 * | Taille | Desktop | Mobile | Usage |
 * |--------|---------|--------|-------|
 * | `sm` | 32rem | centré, 95vw | petit formulaire, liste courte |
 * | `md` | 48rem | tout l'écran moins une marge | formulaire standard |
 * | `lg` | 56rem | tout l'écran moins une marge | formulaire riche |
 * | `xl` | 90vw × 90dvh (max 75rem) | tout l'écran moins une marge | éditeur |
 *
 * Un seul axe de scroll : le contenu défile verticalement, jamais horizontalement.
 */
export type AppDialogSize = "sm" | "md" | "lg" | "xl";

const DESKTOP_SIZE_CLASSNAMES: Record<AppDialogSize, string> = {
    sm: "w-lg max-w-[95vw]",
    md: "w-3xl max-w-[95vw]",
    lg: "w-4xl max-w-[95vw]",
    xl: "w-[90vw] max-w-300 h-[90dvh]",
};

/**
 * Mobile : le dialogue remplit le masque (conteneur flex plein écran) moins une marge,
 * pour rester identifiable comme un dialogue au-dessus de la page.
 * `!` : PrimeReact injecte `.p-dialog { margin; max-height: 90% }` hors @layer, ce qui l'emporte sur les utilities.
 */
const MOBILE_EXPANDED_CLASSNAME = "m-2! flex-1 min-w-0 self-stretch max-h-none!";

/** Le masque écarte le dialogue des zones système (encoche, barre de navigation). */
const MOBILE_MASK_CLASSNAME = "p-safe";

const CONTENT_CLASSNAME = "overflow-x-hidden";

interface AppDialogProps extends DialogProps {
    /**
     * Gabarit du dialogue. Fixe sa largeur sur desktop et son comportement sur mobile.
     * @example
     * <AppDialog size="md" visible header="Ajouter" onHide={hide}>...</AppDialog>
     */
    size: AppDialogSize;
    /** Désactiver pour les dialogs routés (Outlet) où back fonctionne déjà via React Router. @default true */
    backToClose?: boolean;
}

/**
 * `Dialog` PrimeReact dimensionné selon les gabarits de l'application.
 * Seule source de vérité pour la taille des dialogues : ne pas passer de largeur via `style` ou `className`.
 */
export default function AppDialog({ size, backToClose = true, className, maskClassName, contentClassName, visible, onHide, ...props }: AppDialogProps) {
    const { isMobile } = useScreen();
    const isExpanded = isMobile && size !== "sm";

    useBackToClose(backToClose ? visible : false, onHide);

    return (
        <Dialog
            visible={visible}
            onHide={onHide}
            {...props}
            className={classNames(isExpanded ? MOBILE_EXPANDED_CLASSNAME : DESKTOP_SIZE_CLASSNAMES[size], className)}
            maskClassName={classNames(isMobile && MOBILE_MASK_CLASSNAME, maskClassName)}
            contentClassName={classNames(CONTENT_CLASSNAME, contentClassName)}
        />
    );
}
