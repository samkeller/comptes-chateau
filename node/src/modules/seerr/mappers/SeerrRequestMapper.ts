import type { SeerrRequestDto } from "@chocosous/shared";
import type { SeerrRequest } from "../entities/SeerrRequest";

export function toSeerrRequestDto(entity: SeerrRequest): SeerrRequestDto {
    return {
        id: entity.id,
        tmdbId: entity.tmdbId,
        mediaType: entity.mediaType,
        title: entity.title,
        posterUrl: entity.posterUrl,
        status: entity.status,
        downloadedBytes: entity.downloadedBytes ? Number(entity.downloadedBytes) : null,
        totalBytes: entity.totalBytes ? Number(entity.totalBytes) : null,
        estimatedTimeLeft: entity.estimatedTimeLeft,
        issue: entity.issue,
        createdAt: entity.createdAt.toISOString(),
        updatedAt: entity.updatedAt.toISOString(),
    };
}
