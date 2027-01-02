import { subDays, subHours, subMinutes } from "date-fns";
import type { EntityManager } from "typeorm";
import { Like } from "typeorm";
import { SeerrRequest } from "../../../modules/seerr/entities/SeerrRequest";
import type { Scenario } from "./Scenario";

const DEMO = "[Démo]";
const isDemo = Like(`${DEMO}%`);

export const seerrDemo: Scenario = {
    name: "seerr-demo",
    description: "Requêtes Seerr dans tous les statuts (préfixe « [Démo] »).",

    async seed(fixtures, now) {
        await fixtures.seerrRequests.createEach([
            {
                tmdbId: 550,
                mediaType: "movie",
                title: `${DEMO} Fight Club`,
                posterUrl: "https://image.tmdb.org/t/p/w300/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
                status: "processing",
                downloadedBytes: 3_200_000_000,
                totalBytes: 4_500_000_000,
                estimatedTimeLeft: "12 min",
                updatedAt: subMinutes(now, 5),
            },
            {
                tmdbId: 1399,
                mediaType: "tv",
                title: `${DEMO} Breaking Bad`,
                posterUrl: "https://image.tmdb.org/t/p/w300/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg",
                status: "processing",
                downloadedBytes: 800_000_000,
                totalBytes: 12_000_000_000,
                estimatedTimeLeft: "2h 15min",
                updatedAt: subMinutes(now, 2),
            },
            {
                tmdbId: 13,
                mediaType: "movie",
                title: `${DEMO} Forrest Gump`,
                status: "processing",
                downloadedBytes: 4_000_000_000,
                totalBytes: 4_000_000_000,
                estimatedTimeLeft: "00:00:00",
                issue: "Found matching movie via grab history, but release was matched to movie by ID. Manual Import required",
                updatedAt: subMinutes(now, 1),
            },
            {
                tmdbId: 603,
                mediaType: "movie",
                title: `${DEMO} Matrix`,
                posterUrl: "https://image.tmdb.org/t/p/w300/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg",
                status: "pending",
                updatedAt: subHours(now, 1),
            },
            {
                tmdbId: 680,
                mediaType: "movie",
                title: `${DEMO} Pulp Fiction`,
                posterUrl: "https://image.tmdb.org/t/p/w300/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg",
                status: "available",
                updatedAt: subDays(now, 1),
            },
            {
                tmdbId: 1396,
                mediaType: "tv",
                title: `${DEMO} Game of Thrones`,
                posterUrl: "https://image.tmdb.org/t/p/w300/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg",
                status: "available",
                updatedAt: subDays(now, 2),
            },
            {
                tmdbId: 155,
                mediaType: "movie",
                title: `${DEMO} The Dark Knight`,
                posterUrl: "https://image.tmdb.org/t/p/w300/qJ2tW6WMUDux911Bv5cEMObillo.jpg",
                status: "available",
                updatedAt: subDays(now, 3),
            },
            {
                tmdbId: 76479,
                mediaType: "tv",
                title: `${DEMO} The Boys`,
                posterUrl: "https://image.tmdb.org/t/p/w300/stTEycfG9928HYGEISBFaG1ngjM.jpg",
                status: "partial",
                updatedAt: subDays(now, 4),
            },
            {
                tmdbId: 27205,
                mediaType: "movie",
                title: `${DEMO} Inception`,
                posterUrl: "https://image.tmdb.org/t/p/w300/ljsZTbVsrQSqZgWeep2B1QiDKuh.jpg",
                status: "failed",
                updatedAt: subDays(now, 5),
            },
            {
                tmdbId: 496243,
                mediaType: "movie",
                title: `${DEMO} Parasite`,
                posterUrl: "https://image.tmdb.org/t/p/w300/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
                status: "failed",
                updatedAt: subDays(now, 7),
            },
        ]);
    },

    async clean(manager: EntityManager) {
        await manager.delete(SeerrRequest, { title: isDemo });
    },
};
