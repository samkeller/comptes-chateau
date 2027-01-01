import type { SeerrRequestDto } from "@chocosous/shared";
import type { EntityManager, Repository } from "typeorm";
import { AppDataSource } from "../../../db/dataSource";
import { SeerrRequest } from "../entities/SeerrRequest";
import { toSeerrRequestDto } from "../mappers/SeerrRequestMapper";

export default class SeerrService {
    private readonly repo: Repository<SeerrRequest>;

    constructor(manager: EntityManager = AppDataSource.manager) {
        this.repo = manager.getRepository(SeerrRequest);
    }

    async listRequests(): Promise<SeerrRequestDto[]> {
        const requests = await this.repo.find({ order: { updatedAt: "DESC" } });
        return requests.map(toSeerrRequestDto);
    }
}
