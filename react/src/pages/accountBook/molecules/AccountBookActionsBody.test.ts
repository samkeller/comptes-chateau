// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccountLine from "@/interfaces/AccountLine";
import AccountBookActionsBody from "./AccountBookActionsBody";

/**
 * Non-régression du bug de duplication (déc. 2026) : après une duplication, la modale
 * d'édition s'ouvrait sur la ligne d'origine au lieu de la copie. Les corrections saisies
 * réécrivaient alors une opération déjà vérifiée d'un mois passé.
 */

const ACCOUNT_ID = 1;
const ORIGINAL_ID = 5058;
const COPY_ID = 5114;

const { navigate, duplicateLine } = vi.hoisted(() => ({
    navigate: vi.fn(),
    duplicateLine: vi.fn(),
}));

vi.mock("react-router-dom", async (importOriginal) => ({
    ...await importOriginal<typeof import("react-router-dom")>(),
    useNavigate: () => navigate,
}));
vi.mock("@/hooks/useAccountId", () => ({ useAccountId: () => ACCOUNT_ID }));
vi.mock("@/context/useGlobalToast", () => ({ useGlobalToast: () => vi.fn() }));
vi.mock("@/services/AccountLineService", () => ({
    default: class {
        duplicateLine = duplicateLine;
    },
}));

const original = new AccountLine({
    id: ORIGINAL_ID,
    label: "Virement Mariage",
    credit: 500,
    debit: 0,
    isChecked: true,
    transferGroupId: null,
});

let container: HTMLDivElement;
let root: Root;

function clickButton(iconClass: string): Promise<void> {
    const button = container.querySelector(`.${iconClass}`)?.closest("button");
    if (!button) throw new Error(`Bouton ${iconClass} introuvable`);
    return act(async () => {
        button.click();
    });
}

describe("AccountBookActionsBody", () => {
    beforeEach(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        vi.clearAllMocks();
        duplicateLine.mockResolvedValue(new AccountLine({ ...original, id: COPY_ID, label: "Virement Mariage (1)", isChecked: false }));
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it("opens the duplicated line, not the original, after a duplication", async () => {
        const onDuplicate = vi.fn();
        act(() => root.render(createElement(AccountBookActionsBody, { data: original, onDuplicate })));

        await clickButton("pi-copy");

        expect(duplicateLine).toHaveBeenCalledWith(ACCOUNT_ID, ORIGINAL_ID);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(`/${ACCOUNT_ID}/accountBook/${COPY_ID}`);
        expect(onDuplicate).toHaveBeenCalledWith(COPY_ID);
    });

    it("still opens the line itself from the edit button", async () => {
        act(() => root.render(createElement(AccountBookActionsBody, { data: original })));

        await clickButton("pi-pencil");

        expect(navigate).toHaveBeenCalledWith(`/${ACCOUNT_ID}/accountBook/${ORIGINAL_ID}`);
        expect(duplicateLine).not.toHaveBeenCalled();
    });
});
