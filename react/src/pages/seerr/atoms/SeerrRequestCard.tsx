import type { SeerrRequestDto } from "@chocosous/shared";
import SeerrStatusTag from "./SeerrStatusTag";
import SeerrProgressBar from "./SeerrProgressBar";
import SeerrIssueAlert from "./SeerrIssueAlert";

const PLACEHOLDER_POSTER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='92' height='138' fill='%23374151'%3E%3Crect width='92' height='138' rx='4'/%3E%3Ctext x='46' y='69' text-anchor='middle' dominant-baseline='central' font-size='28' fill='%236b7280'%3E🎬%3C/text%3E%3C/svg%3E";

function formatRelativeDate(isoString: string): string {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);

    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Il y a ${diffH} h`;
    const diffD = Math.floor(diffH / 24);
    if (diffD === 1) return "Hier";
    if (diffD < 30) return `Il y a ${diffD} j`;
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

interface SeerrRequestCardProps {
    request: SeerrRequestDto;
}

export default function SeerrRequestCard({ request }: SeerrRequestCardProps) {
    const mediaLabel = request.mediaType === "movie" ? "Film" : "Série";

    return (
        <article className="flex gap-3 rounded-lg border border-surface p-3">
            <img
                src={request.posterUrl || PLACEHOLDER_POSTER}
                alt={`Affiche de ${request.title}`}
                className="w-[4rem] h-[6rem] rounded object-cover shrink-0"
                loading="lazy"
            />
            <div className="flex flex-1 min-w-0 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <h3 className="m-0 truncate text-sm font-semibold">{request.title}</h3>
                        <span className="text-xs text-surface-500">{mediaLabel}</span>
                    </div>
                    <SeerrStatusTag status={request.status} />
                </div>
                {request.issue
                    ? <SeerrIssueAlert request={request} issue={request.issue} />
                    : <SeerrProgressBar request={request} />}
                <span className="mt-auto text-xs text-surface-400">
                    {formatRelativeDate(request.updatedAt)}
                </span>
            </div>
        </article>
    );
}
