import type { SeerrRequestDto, SeerrStatus } from "@chocosous/shared";
import { ProgressBar } from "primereact/progressbar";

/** Une série « partielle » peut encore télécharger des épisodes. */
const DOWNLOADING_STATUSES: SeerrStatus[] = ["processing", "partial"];

interface SeerrProgressBarProps {
    request: SeerrRequestDto;
}

export default function SeerrProgressBar({ request }: SeerrProgressBarProps) {
    if (request.downloadedBytes == null || request.totalBytes == null || !DOWNLOADING_STATUSES.includes(request.status)) {
        return null;
    }

    const isDownloaded = request.downloadedBytes >= request.totalBytes;
    const percent = Math.min(100, Math.floor((request.downloadedBytes / request.totalBytes) * 100));
    const remaining = request.estimatedTimeLeft ? ` — ${request.estimatedTimeLeft} restant` : "";
    const label = isDownloaded ? "Téléchargé, en attente de rangement" : `${percent} %${remaining}`;

    return (
        <div className="flex flex-col gap-1">
            <ProgressBar value={percent} showValue={false} style={{ height: "0.4rem" }} />
            <span className="text-xs text-surface-500">{label}</span>
        </div>
    );
}
