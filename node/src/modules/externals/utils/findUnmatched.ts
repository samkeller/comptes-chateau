/**
 * Associe chaque élément à au plus un candidat, en en associant le plus possible, et retourne ceux qui restent seuls.
 *
 * Prendre le premier candidat libre ne suffit pas : il peut être le seul possible pour un élément suivant.
 * Un candidat déjà pris est donc réattribué quand son élément peut en prendre un autre (chemins augmentants).
 */
export function findUnmatched<T, C>(items: T[], candidates: C[], isMatch: (item: T, candidate: C) => boolean): T[] {
    const ownerByCandidate = new Map<C, T>();

    const assign = (item: T, visited: Set<C>): boolean => {
        for (const candidate of candidates) {
            if (visited.has(candidate) || !isMatch(item, candidate)) continue;
            visited.add(candidate);

            const owner = ownerByCandidate.get(candidate);
            if (owner === undefined || assign(owner, visited)) {
                ownerByCandidate.set(candidate, item);
                return true;
            }
        }
        return false;
    };

    return items.filter((item) => !assign(item, new Set()));
}
