import { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { confirmDialog } from "primereact/confirmdialog";
import { DeleteButton } from "@/components/atoms/actions/ActionButtons";
import { DELETE_CONFIRMATION } from "@/components/atoms/primereact/dialog/deleteConfirmation";
import { MarkdownRenderer } from "@/components/atoms/MarkdownRenderer";
import KanbanService from "../../../services/kanban/KanbanService";
import MarkdownEditor from "../../../components/form/markdown/MarkdownEditor";
import UserAvatar from "../../../components/atoms/UserAvatar";
import type { KanbanCommentResponse } from "@chocosous/shared";
import { useConnectedUser } from "../../../context/useConnectedUser";
import { User } from "@/interfaces/core/User";
import FillRemainingHeight from "@/components/layout/FillRemainingHeight";
import { ScrollPanel } from "primereact/scrollpanel";

interface KanbanCommentSectionProps {
    taskId: number;
    onCommentCountChange: (commentCount: number) => void;
}

function toCommentDateFormat(iso: string): string {
    return new Date(iso).toLocaleString("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

const service = new KanbanService();

export default function KanbanCommentSection({ taskId, onCommentCountChange }: KanbanCommentSectionProps) {
    const { connectedUser } = useConnectedUser();

    const [comments, setComments] = useState<KanbanCommentResponse[]>([]);
    const [newContent, setNewContent] = useState<string>("");
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        service.getTaskComments(taskId)
            .then(setComments)
            .finally(() => {
                setLoading(false);
            });
    }, [taskId]);

    function handleSubmit() {
        if (newContent.trim().length === 0) return;

        setSubmitting(true);
        service
            .createComment(taskId, newContent)
            .then((created) => {
                setComments(prev => [...prev, created]);
                onCommentCountChange(comments.length + 1);
                setNewContent("");
            })
            .finally(() => {
                setSubmitting(false);
            });
    }

    function handleDelete(commentId: number) {
        service
            .deleteComment(commentId)
            .then(() => {
                setComments(prev => prev.filter(c => c.id !== commentId));
                onCommentCountChange(Math.max(0, comments.length - 1));
            })
    }

    /** Affichée par le `ConfirmDialog` de KanbanTaskDialog. */
    function confirmDelete(commentId: number): void {
        confirmDialog({
            ...DELETE_CONFIRMATION,
            header: "Supprimer le commentaire",
            message: "Voulez-vous vraiment supprimer ce commentaire ?",
            accept: () => handleDelete(commentId),
        });
    }

    return (
        <FillRemainingHeight>
            <ScrollPanel className="w-full h-full">
                <div className="flex flex-col">
                    <h3 className="text-sm font-semibold text-surface-500 uppercase tracking-wide">
                        Commentaires {!loading && `(${comments.length})`}
                    </h3>
                    <ScrollPanel className="min-h-50 flex-1">
                        <div className="flex flex-col gap-2">
                            {loading && (
                                <div className="text-muted-color text-sm italic">Chargement…</div>
                            )}
                            {!loading && comments.length === 0 && (
                                <div className="rounded-lg border border-dashed border-surface-300/60 px-3 py-4 text-sm italic text-muted-color text-center">
                                    Aucun commentaire pour le moment
                                </div>
                            )}
                            {comments.map(comment => {
                                const commentUser = new User({
                                    id: comment.authorId,
                                    username: comment.authorUsername,
                                    avatar: comment.authorAvatar,
                                });
                                const isOwn = connectedUser?.id === comment.authorId;

                                return (
                                    <div key={comment.id} className="flex gap-2 group">
                                        <div className="shrink-0 mt-1">
                                            <UserAvatar user={commentUser} />
                                        </div>
                                        <div className="flex flex-col gap-1 grow min-w-0">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-sm font-semibold text-surface-600">
                                                    {comment.authorUsername}
                                                </span>
                                                <span className="text-xs text-muted-color">
                                                    {toCommentDateFormat(comment.createdAt)}
                                                </span>
                                                {isOwn && (
                                                    <div className="ml-auto">
                                                        <DeleteButton
                                                            label="Supprimer le commentaire"
                                                            onClick={() => confirmDelete(comment.id)}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="tiptap rounded-lg bg-surface-0/40 px-3 py-2 text-sm text-surface-600/90 [&_p]:m-0">
                                                <MarkdownRenderer>{comment.content}</MarkdownRenderer>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </ScrollPanel>

                    <div className="border-t border-surface py-3">
                        <div className="h-full w-full relative">
                            <MarkdownEditor
                                value={newContent}
                                onChange={setNewContent}
                            />
                            <Button
                                className="absolute! right-2 bottom-2 z-10!"
                                icon="pi pi-send"
                                text rounded
                                aria-label="Envoyer le commentaire"
                                tooltip="Envoyer le commentaire"
                                disabled={newContent.trim().length === 0 || submitting}
                                loading={submitting}
                                onClick={handleSubmit}
                                tooltipOptions={{ position: "left" }}
                            />
                        </div>
                    </div>
                </div>
            </ScrollPanel>
        </FillRemainingHeight>
    );
}
