import type { SeerrRequestDto } from "@chocosous/shared";
import { ProgressBar } from "primereact/progressbar";

interface SeerrProgressBarProps {
    request: SeerrRequestDto;
}

export default function SeerrProgressBar({ request }: SeerrProgressBarProps) {
    if (request.downloadedBytes == null || request.totalBytes == null || request.status !== "processing") {
        return null;
    }

    const percent = Math.min(100, Math.round((request.downloadedBytes / request.totalBytes) * 100));
    const remaining = request.estimatedTimeLeft ? ` — ${request.estimatedTimeLeft} restant` : "";

    return (
        <div className="flex flex-col gap-1">
            <ProgressBar value={percent} showValue={false} style={{ height: "0.4rem" }} />
            <span className="text-xs text-surface-500">{percent} %{remaining}</span>
        </div>
    );
}
