import { showGlobalToast, type GlobalToastMessage } from "../services/GlobalToast";

export function useGlobalToast(): (message: GlobalToastMessage) => void {
    return showGlobalToast;
}
