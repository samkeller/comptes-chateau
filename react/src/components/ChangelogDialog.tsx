import AppDialog from "@/components/atoms/primereact/dialog/AppDialog";
import changelog from "@assets/CHANGELOG.md?raw";
import { MarkdownRenderer } from "./atoms/MarkdownRenderer";
import Sprite from "./atoms/Sprite/Sprite";

interface ChangelogDialogProps {
    hideDialog: () => void;
}

export default function ChangelogDialog({ hideDialog }: ChangelogDialogProps) {

    return (
        <AppDialog
            visible={true} onHide={hideDialog}
            header={
                <div className="flex items-center gap-2">
                    <Sprite catVariant="toulouse" actionVariant="sleep2LeftFront" />
                    <h2>Changelog</h2>
                </div>
            }
            size="md"
            modal
            dismissableMask
        >
            <MarkdownRenderer>{changelog}</MarkdownRenderer>
        </AppDialog>
    );
}
