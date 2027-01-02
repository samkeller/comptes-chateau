import type { SeerrRequestDto } from "@chocosous/shared";
import { Tag } from "primereact/tag";

interface SeerrIssueAlertProps {
    request: SeerrRequestDto;
    issue: string;
}

export default function SeerrIssueAlert({ request, issue }: SeerrIssueAlertProps) {
    const tool = request.mediaType === "movie" ? "Radarr" : "Sonarr";

    return (
        <div className="flex flex-col items-start gap-1">
            <Tag value="Action requise" severity="danger" icon="pi pi-exclamation-triangle" />
            <span className="text-xs text-surface-500 break-words">
                À traiter dans {tool} (Activity &gt; Queue) : {issue}
            </span>
        </div>
    );
}
