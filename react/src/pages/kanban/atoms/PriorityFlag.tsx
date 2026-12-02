import { useScreen } from "@/hooks/useScreen";
import type { KanbanTaskPriority } from "@chocosous/shared";
import { getPriorityColor, getPriorityLabel } from "./priorityUtils";

interface PriorityFlagProps {
    priority: KanbanTaskPriority
}

export default function PriorityFlag({ priority }: PriorityFlagProps) {
    const { isMobile } = useScreen();

    return (
        <div className="flex items-center gap-1.5">
            <i
                className="pi pi-flag-fill"
                style={{ color: getPriorityColor(priority) }}
                data-pr-tooltip={getPriorityLabel(priority)}
            />
            {!isMobile && <span className="capitalize tracking-wide">{getPriorityLabel(priority)}</span>}
        </div>
    )
}