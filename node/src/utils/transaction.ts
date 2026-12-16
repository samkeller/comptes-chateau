import type { EntityManager, QueryRunner } from "typeorm";

/** Effets à déclencher au commit, pour chaque transaction ouverte par `runInTransaction`. */
const effectsByQueryRunner = new WeakMap<QueryRunner, (() => void)[]>();

/**
 * Exécute `work` de façon atomique, sans transaction imbriquée inutile.
 * - Si le manager appartient déjà à une transaction active, on la réutilise :
 *   l'atomicité est garantie par la transaction englobante (commit/rollback communs)
 *   et on évite le SAVEPOINT que TypeORM émettrait pour une transaction imbriquée.
 * - Sinon, une nouvelle transaction est ouverte, puis les effets de `afterCommit` sont déclenchés.
 */
export async function runInTransaction<T>(
    manager: EntityManager,
    work: (manager: EntityManager) => Promise<T>,
): Promise<T> {
    if (manager.queryRunner?.isTransactionActive) return work(manager);

    const effects: (() => void)[] = [];
    const result = await manager.transaction((transactionManager) => {
        if (transactionManager.queryRunner) effectsByQueryRunner.set(transactionManager.queryRunner, effects);
        return work(transactionManager);
    });
    effects.forEach((effect) => effect());
    return result;
}

/**
 * Déclenche un effet de bord (événement temps réel…) une fois la transaction de `manager` validée,
 * et l'abandonne si elle est annulée. Hors d'une transaction de `runInTransaction`, il part tout de suite.
 */
export function afterCommit(manager: EntityManager, effect: () => void): void {
    const effects = manager.queryRunner?.isTransactionActive
        ? effectsByQueryRunner.get(manager.queryRunner)
        : undefined;
    if (effects) effects.push(effect);
    else effect();
}
