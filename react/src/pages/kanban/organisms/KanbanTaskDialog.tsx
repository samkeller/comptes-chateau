import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import KanbanColumn from "../../../interfaces/kanban/KanbanColumn"
import { useState } from "react";
import { Button } from "primereact/button";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { CancelButton, ConfirmButton, DeleteButton } from "@/components/atoms/actions/ActionButtons";
import KanbanService from "../../../services/kanban/KanbanService";
import KanbanTask from "../../../interfaces/kanban/KanbanTask";
import { showGlobalToast } from "../../../services/GlobalToast";
import { User } from "../../../interfaces/core/User";
import TailwindTag from "@/components/atoms/TailwindTag";
import type { CreateKanbanTaskRequest } from "@chocosous/shared";
import KanbanCommentSection from "./KanbanCommentSection";
import { useScreen } from "@/hooks/useScreen";
import KanbanTaskDialogForm from "../molecules/KanbanTaskDialogForm";
import { TabMenu } from "primereact/tabmenu";


interface KanbanTaskDialogProps {
    columns: KanbanColumn[],
    allTags: string[],
    allUsers: User[],
    task: KanbanTask,
    initialTab: "task" | "comments",
    onCommentCountChange: (taskId: number, commentCount: number) => void,
    closeDialog: (reloadList: boolean) => void
}

export default function KanbanTaskDialog({
    columns,
    allTags,
    allUsers,
    task,
    initialTab,
    onCommentCountChange,
    closeDialog,
}: KanbanTaskDialogProps) {
    const service = new KanbanService();
    const { isMobile } = useScreen();
    const [activeTabIndex, setActiveTabIndex] = useState(initialTab === "comments" ? 1 : 0);

    /**
     * Obligé de copier l'objet task dans un state local pour pouvoir éditer les champs, sinon on modifie directement l'objet passé en props et ça fait n'importe quoi (le formulaire se met à jour à chaque changement de champ et perd le focus)
     */
    const [taskData, setTaskData] = useState<CreateKanbanTaskRequest>({
        ...task,
        assigneeIds: task.assignees.map(assignee => assignee.id),
    });

    const isCreation = task.id === 0;

    const tabs = [
        {
            label: "Tâche",
            icon: "pi pi-pencil",
        },
        ...(!isCreation
            ? [{
                label: "Commentaires",
                icon: "pi pi-comments",
            }]
            : []),
    ];

    function handleSubmit() {
        const persistPromise = isCreation
            ? service.createKanbanTask(taskData)
            : service.saveKanbanTask(taskData, task.id);

        persistPromise
            .then(() => {
                showGlobalToast({
                    severity: "success",
                    summary: isCreation ? "Tâche ajoutée" : "Tâche modifiée",
                });
                closeDialog(true);
            })
    }

    function deleteTask() {
        service
            .deleteTask(task.id)
            .then(() => {
                showGlobalToast({
                    severity: "success",
                    summary: "Tâche supprimée",
                });
                closeDialog(true);
            })
    }

    function confirmDeleteTask(): void {
        confirmDialog({
            ...DELETE_CONFIRMATION,
            header: "Supprimer la tâche",
            message: `Supprimer la tâche « ${task.title} » et ses commentaires ?`,
            accept: deleteTask,
        });
    }

    function markTaskAsDone() {
        service
            .markTaskAsDone(task.id)
            .then(() => {
                showGlobalToast({
                    severity: "success",
                    summary: "Tâche terminée !",
                    detail: "Bravo à toute la chocoteam pour ce chocoexploit ! 🍫😺"
                });
                closeDialog(true);
            })
    }

    const header = (
        <div className="flex flex-row gap-2 justify-between w-full">
            <div className="flex items-center gap-2 min-w-0">
                <TailwindTag>
                    {task.id === 0 ? "New" : `#${task.id}`}
                </TailwindTag>
                <h2>{taskData.title}</h2>
            </div>
            <div className="flex items-center gap-1 self-end sm:self-auto">
                {!isCreation && !task.isDone && (
                    <Button
                        icon="pi pi-check"
                        severity="success"
                        text rounded
                        className="h-10 w-10"
                        aria-label="Marquer comme terminée"
                        tooltip="Marquer comme terminée"
                        onClick={markTaskAsDone}
                    />
                )}
                {!isCreation && task.isDone && (
                    <span className="flex items-center gap-1 text-success text-sm px-1">
                        <i className="pi pi-check-circle" />
                        Terminée
                    </span>
                )}
                {!isCreation && (
                    <DeleteButton
                        label="Supprimer la tâche"
                        onClick={confirmDeleteTask}
                    />
                )}
            </div>
        </div>
    );

    const footer = (
        <div className="flex justify-end gap-2">
            <CancelButton showLabel onClick={() => closeDialog(false)} />
            <ConfirmButton showLabel label={isCreation ? "Ajouter" : "Enregistrer"} onClick={handleSubmit} />
        </div>
    );

    return (
        <AppDialog
            visible
            onHide={() => closeDialog(false)}
            size="xl"
            contentClassName="flex flex-col min-h-0 flex-1 overflow-hidden"
            closeOnEscape
            dismissableMask
            draggable={false}
            header={header}
            footer={footer}
        >
            {/* Partagé avec KanbanCommentSection : un seul ConfirmDialog sans groupe par écran. */}
            <ConfirmDialog />

            {/* Tabs mobile */}
            {isMobile && (
                <TabMenu
                    className="shrink-0 pb-4"
                    model={tabs}
                    activeIndex={activeTabIndex}
                    onTabChange={(e) => setActiveTabIndex(e.index)}
                />
            )}

            {/* Main content */}
            <div className="flex gap-6">
                {/* Left column: task form */}
                {(!isMobile || activeTabIndex === 0) && (
                    <div className="flex-1">
                        <KanbanTaskDialogForm
                            taskData={taskData}
                            setTaskData={setTaskData}
                            allTags={allTags}
                            columns={columns}
                            allUsers={allUsers}
                        />
                    </div>
                )}

                {/* Right column: comments */}
                {
                    (!isMobile || activeTabIndex === 1) && !isCreation &&
                    <div className="flex-1">
                        <KanbanCommentSection
                            taskId={task.id}
                            onCommentCountChange={(commentCount) => onCommentCountChange(task.id, commentCount)}
                        />
                    </div>
                }
            </div>

        </AppDialog>
    )
}