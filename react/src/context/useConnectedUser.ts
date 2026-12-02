import { useContext } from "react";
import { ConnectedUserContext, type ConnectedUserContextValue } from "./connectedUserContextValue";

export function useConnectedUser(): ConnectedUserContextValue {
    const ctx = useContext(ConnectedUserContext);
    if (!ctx) throw new Error("useConnectedUser must be used within ConnectedUserProvider");
    return ctx;
}
