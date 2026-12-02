import { createContext } from "react";

export interface XpFeedbackContextValue {
    pulseKey: number;
    pulseType: "gain" | "level-up" | null;
    lastGainedXp: number | null;
    previousTotalXp: number | null;
}

export const XpFeedbackContext = createContext<XpFeedbackContextValue | null>(null);
