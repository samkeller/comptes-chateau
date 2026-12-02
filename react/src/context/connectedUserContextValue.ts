import { createContext } from "react";
import type { User } from "../interfaces/core/User";

export interface ConnectedUserContextValue {
    connectedUser: User | null;
    loading: boolean;
    refreshUser: () => Promise<User>;
    clearUser: () => void;
    setUserTotalXp: (totalXp: number) => void;
}

export const ConnectedUserContext = createContext<ConnectedUserContextValue | null>(null);
