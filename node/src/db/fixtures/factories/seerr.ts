import type { DeepPartial, EntityManager } from "typeorm";
import { SeerrRequest } from "../../../modules/seerr/entities/SeerrRequest";
import { EntityFactory } from "../EntityFactory";

export class SeerrRequestFactory extends EntityFactory<SeerrRequest> {
    constructor(manager: EntityManager) {
        super(manager, SeerrRequest);
    }

    protected defaults(sequence: number): DeepPartial<SeerrRequest> {
        return {
            tmdbId: 100_000 + sequence,
            mediaType: "movie",
            title: `Film ${sequence}`,
            posterUrl: null,
            status: "pending",
            seerrRequestId: null,
            downloadedBytes: null,
            totalBytes: null,
            estimatedTimeLeft: null,
            issue: null,
        };
    }
}
