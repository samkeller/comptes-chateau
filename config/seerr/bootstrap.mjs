#!/usr/bin/env node
/**
 * Import initial des requêtes Seerr vers l'appli Railway.
 *
 * Usage (depuis le homelab, où Seerr est accessible) :
 *   SEERR_URL=http://localhost:5055 \
 *   SEERR_API_KEY=ton-api-key \
 *   APP_URL=https://ton-app.up.railway.app \
 *   WEBHOOK_SECRET=ton-token \
 *   node bootstrap.mjs
 */

const SEERR_URL = process.env.SEERR_URL ?? "http://localhost:5055";
const SEERR_API_KEY = process.env.SEERR_API_KEY;
const APP_URL = process.env.APP_URL;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

if (!SEERR_API_KEY || !APP_URL || !WEBHOOK_SECRET) {
    console.error("Variables requises : SEERR_API_KEY, APP_URL, WEBHOOK_SECRET");
    process.exit(1);
}

const STATUS_MAP = {
    1: "pending",      // UNKNOWN
    2: "pending",      // PENDING
    3: "processing",   // PROCESSING
    4: "partial",      // PARTIALLY_AVAILABLE
    5: "available",    // AVAILABLE
};

async function seerrGet(path) {
    const res = await fetch(`${SEERR_URL}/api/v1${path}`, {
        headers: { "X-Api-Key": SEERR_API_KEY },
    });
    if (!res.ok) throw new Error(`Seerr ${path}: ${res.status}`);
    return res.json();
}

async function fetchAllRequests() {
    const pageSize = 20;
    let skip = 0;
    const all = [];

    while (true) {
        const data = await seerrGet(`/request?take=${pageSize}&skip=${skip}&sort=added`);
        const results = data.results ?? [];
        all.push(...results);
        if (results.length < pageSize) break;
        skip += pageSize;
    }

    return all;
}

function mapRequest(req) {
    const media = req.media;
    if (!media?.tmdbId) return null;

    const mediaType = req.type === "tv" ? "tv" : "movie";
    const title = media.title ?? media.name ?? `TMDB #${media.tmdbId}`;
    const posterUrl = media.posterPath ? `https://image.tmdb.org/t/p/w300${media.posterPath}` : "";
    const status = STATUS_MAP[media.status] ?? "pending";

    return {
        tmdbId: media.tmdbId,
        mediaType,
        title,
        posterUrl,
        status,
        seerrRequestId: req.id,
    };
}

async function main() {
    console.log(`Fetching requests from ${SEERR_URL}...`);
    const requests = await fetchAllRequests();
    console.log(`Found ${requests.length} request(s)`);

    const items = requests.map(mapRequest).filter(Boolean);
    console.log(`Mapped ${items.length} valid item(s)`);

    if (items.length === 0) {
        console.log("Nothing to import.");
        return;
    }

    const res = await fetch(`${APP_URL}/api/seerr/bootstrap`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${WEBHOOK_SECRET}`,
        },
        body: JSON.stringify({ items }),
    });

    if (!res.ok) {
        console.error(`Bootstrap failed: ${res.status} ${await res.text()}`);
        process.exit(1);
    }

    const result = await res.json();
    console.log(`Done: ${result.imported} imported`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
