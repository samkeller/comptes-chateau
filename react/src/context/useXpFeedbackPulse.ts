import { useContext } from "react";
import { XpFeedbackContext, type XpFeedbackContextValue } from "./xpFeedbackContextValue";

export function useXpFeedbackPulse(): XpFeedbackContextValue {
    const context = useContext(XpFeedbackContext);

    if (!context) {
        throw new Error("useXpFeedbackPulse must be used within XpFeedbackProvider");
    }

    return context;
}
