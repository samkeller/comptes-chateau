import { AppDataSource } from "../../../db/dataSource";
import customLog from "../../../jobs/customLog";
import type { Repository } from "typeorm";
import { randomUUID } from "crypto";
import { User } from "../entities/User";
import { xpEventBus } from "../events/XpEventBus";
import { USER_XP_ACTIONS, UserXpActionDto, UserXpLogDto, type UserXpActionsPointsKeys, type XpUpdatedEvent } from "@chocosous/shared";
import { UserNotFoundError } from "./errors/UserNotFoundError";
import { UserXpLog } from "../entities/UserXpLog";
import { afterCommit, runInTransaction } from "../../../utils/transaction";
import { toUserXpLogDto } from "../mappers/UserXpLogMapper";


export default class UserXpService {
    private userRepo: Repository<User>;
    private userXpLogRepo: Repository<UserXpLog>;

    constructor(
        private readonly manager = AppDataSource.manager,
    ) {
        this.userRepo = manager.getRepository(User);
        this.userXpLogRepo = manager.getRepository(UserXpLog);
    }

    async addXPForUser(userId: number, action: UserXpActionsPointsKeys, multiplicator: number = 1): Promise<User> {
        const user = await this.userRepo.findOne({ where: { id: userId } });

        if (!userId || !user) throw new UserNotFoundError(`User with id ${userId} not found`);

        const actionXp = USER_XP_ACTIONS[action].xp;
        const previousTotalXp = user.totalXp;
        const gainedXp = actionXp * multiplicator;

        // Transaction : Log XP et update user vont de pair.
        const { updatedUser } = await runInTransaction(this.manager, async (manager) => {
            const userXpLogRepo = manager.getRepository(UserXpLog);
            const userRepo = manager.getRepository(User);

            await userRepo.increment({ id: userId }, "totalXp", gainedXp);

            const updatedUser = await userRepo.findOne({ where: { id: userId } });

            if (!updatedUser) throw new UserNotFoundError(`User with id ${userId} not found`);

            const xpLog = userXpLogRepo.create({
                userId: userId,
                action: action,
                actionXp: actionXp,
                multiplicator: multiplicator,
            });

            await userXpLogRepo.save(xpLog);

            return { updatedUser };
        });

        customLog("INFO", `Added ${gainedXp} XP to user with id ${userId}`, "service");

        const gainedEvent: XpUpdatedEvent = {
            eventId: randomUUID(),
            type: "xp.updated",
            userId,
            occurredAt: new Date().toISOString(),
            gainedXp,
            previousTotalXp,
            newTotalXp: updatedUser.totalXp,
        };

        // Un gain annulé avec la transaction englobante ne doit pas être affiché.
        afterCommit(this.manager, () => xpEventBus.emit(gainedEvent));

        return updatedUser;
    }

    async getAll(): Promise<UserXpLogDto[]> {
        const logs = await this.userXpLogRepo.find({
            relations: ["user"]
        });
        return logs.map(log => toUserXpLogDto(log, log.user));
    }

    /**
     * Renvoies USER_XP_ACTIONS sous forme de tableau structuré (dto)
     * @returns 
     */
    getActions(): UserXpActionDto[] {
        return Object.entries(USER_XP_ACTIONS).map(
            ([key, value]) => ({
                key: key as UserXpActionsPointsKeys,
                ...value,
            })
        );
    }
}
