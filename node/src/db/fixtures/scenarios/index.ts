import { accountsDemo } from "./accountsDemo";
import { budgetInsightsDemo } from "./budgetInsightsDemo";
import { notificationsDemo } from "./notificationsDemo";
import type { Scenario } from "./Scenario";
import { seerrDemo } from "./seerrDemo";

/**
 * Scénarios disponibles via `npm run seed`.
 * Nouveau scénario : un fichier dans ce dossier qui implémente `Scenario`, ajouté ici.
 */
export const scenarios: Scenario[] = [
    accountsDemo,
    notificationsDemo,
    budgetInsightsDemo,
    seerrDemo,
];
