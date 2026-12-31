import { useEffect, useRef } from "react";

type CloseFn = () => void;

const stack: CloseFn[] = [];
let suppressCount = 0;
let nextId = 0;

window.addEventListener("popstate", () => {
    if (suppressCount > 0) {
        suppressCount--;
        return;
    }
    stack.pop()?.();
});

/**
 * PWA / mobile : le bouton « retour » ferme le panneau au lieu de naviguer en arrière.
 *
 * Pousse une entrée dans l'historique à l'ouverture et la retire à la fermeture.
 * Gère l'empilement : seul le dialog du dessus réagit au back.
 */
export function useBackToClose(open: boolean | undefined, close: () => void): void {
    const closeRef = useRef(close);
    closeRef.current = close;

    useEffect(() => {
        if (!open) return;

        const id = ++nextId;
        window.history.pushState({ ...window.history.state, appDialog: id }, "");

        const entry: CloseFn = () => closeRef.current();
        stack.push(entry);

        return () => {
            const i = stack.indexOf(entry);
            if (i !== -1) {
                stack.splice(i, 1);
                if (window.history.state?.appDialog === id) {
                    suppressCount++;
                    window.history.back();
                }
            }
        };
    }, [open]);
}
