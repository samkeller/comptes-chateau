import { Card } from "primereact/card";
import KanbanTask from "../../interfaces/kanban/KanbanTask"
import PriorityFlag from "./atoms/PriorityFlag";
import { useDraggable } from "@dnd-kit/core";
import UserAvatar from "../../components/atoms/UserAvatar";
import { AvatarGroup } from "primereact/avatargroup";
import TailwindTag from "@/components/atoms/TailwindTag";
import { useScreen } from "@/hooks/useScreen";

interface KanbanTaskCardProps {
    task: KanbanTask,
    setSelectedTask?: (task: KanbanTask, initialTab?: "task" | "comments") => void,
}

export default function KanbanTaskCard({ task, setSelectedTask }: KanbanTaskCardProps) {
    const { isDesktop } = useScreen();
    const { attributes, listeners, setNodeRef } = useDraggable({
        id: task.id,
        disabled: !isDesktop,
    });
    const header = (
        <div className="flex flex-row items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
                <span className="line-clamp-2 wrap-break-words text-[0.95rem] font-bold leading-5">
                    {task.title}
                </span>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
                {
                    task.commentCount > 0 && (
                        <span className="flex items-center gap-1 text-xs text-primary">
                            <i className="pi pi-comments" />
                            {task.commentCount}
                        </span>
                    )
                }

                {task.assignees.length > 0 && (
                    <AvatarGroup>
                        {task.assignees.map((assignee) => <UserAvatar key={assignee.id} user={assignee} />)}
                    </AvatarGroup>
                )}

                <div className="text-sm">
                    <TailwindTag>
                        <PriorityFlag priority={task.priority} />
                    </TailwindTag>
                </div>
                {task.isDone && (
                    <span aria-label="Terminée" className="text-success">
                        <i className="pi pi-check-circle" />
                    </span>
                )}
            </div>
        </div>
    );

    return (
        <div
            ref={setNodeRef}
            // Si PC -> On ajoute les fonctions DnD
            {...(isDesktop && listeners)}
            {...(isDesktop && attributes)}
            className={`group relative ${isDesktop ? "cursor-grab" : ""}`}
        >
            <Card
                title={header}
                className={`w-full cursor-pointer rounded-xl border p-2 shadow-sm transition-all duration-200 hover:shadow-lg ${task.isDone
                    ? "border-success/40 bg-surface-50/50 opacity-60 hover:border-success/60"
                    : "border-surface bg-surface-50/90 hover:border-primary/60"
                    }`}
                pt={{
                    title: { className: "m-0" },
                    content: { className: "pt-2" },
                }}
                onClick={() => setSelectedTask && setSelectedTask(task)}
            />
        </div >
    )
}