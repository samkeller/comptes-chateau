import { type ReactNode, useCallback, useEffect, useState } from "react";
import UserService from "../services/UserService";
import { User } from "../interfaces/core/User";
import { ConnectedUserContext } from "./connectedUserContextValue";

export function ConnectedUserProvider({ children }: { children: ReactNode }) {
    const [connectedUser, setConnectedUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        const me = await new UserService().me();
        setConnectedUser(me);
        return me;
    }, []);

    const clearUser = useCallback(() => {
        setConnectedUser(null);
    }, []);

    const setUserTotalXp = useCallback((totalXp: number) => {
        setConnectedUser((previousUser) => {
            if (!previousUser) {
                return previousUser;
            }

            return new User({
                ...previousUser,
                totalXp,
            });
        });
    }, []);

    useEffect(() => {
        // Chargement initial de l'utilisateur connecté (source de vérité : API).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshUser().finally(() => setLoading(false));
    }, [refreshUser]);
    return (
        <ConnectedUserContext.Provider value={{ connectedUser, loading, refreshUser, clearUser, setUserTotalXp }}>
            {children}
        </ConnectedUserContext.Provider>
    );
}
