import { Editor } from "@tiptap/react";
import { Toolbar } from "primereact/toolbar";
import { Button, ButtonProps } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { SelectItem } from "primereact/selectitem";

interface MarkdownToolbarProps {
    editor: Editor | null;
}

type HeadingLevel = 1 | 2 | 3;

type HeadingOption = SelectItem & {
    /**
     * On ajoute une propriété `tag` pour indiquer le type de balise HTML correspondant.
     */
    tag: "p" | "h1" | "h2" | "h3";
};

const HEADING_OPTIONS: HeadingOption[] = [
    { value: 0, label: "Paragraphe", tag: "p" },
    { value: 1, label: "Titre 1", tag: "h1" },
    { value: 2, label: "Titre 2", tag: "h2" },
    { value: 3, label: "Titre 3", tag: "h3" },
];

function getActiveHeadingLevel(editor: Editor): number {
    for (const level of [1, 2, 3] as HeadingLevel[]) {
        if (editor.isActive("heading", { level })) {
            return level;
        }
    }
    return 0;
}

export default function MarkdownToolbar({ editor }: MarkdownToolbarProps) {
    if (!editor) return null;

    function onHeadingChange(level: number) {
        if (!editor) return;

        const chain = editor.chain().focus();

        if (level === 0) {
            chain.setParagraph().run();
            return;
        }

        chain.setHeading({ level: level as HeadingLevel }).run();
    }

    /**
     * Associe chaque option de titre à son rendu HTML correspondant pour l'afficher tel que le .css le rendra.
     * @param option 
     * @returns 
     */
    const styledDropdownItemTemplate = (option: HeadingOption) => {
        switch (option.tag) {
            case "p":
                return <p>{option.label}</p>
            case "h1":
                return <h1>{option.label}</h1>
            case "h2":
                return <h2>{option.label}</h2>
            case "h3":
                return <h3>{option.label}</h3>

            default:
                return <span>{option.label}</span>
        }
    }

    const btnProps: (isActive: boolean) => ButtonProps = (isActive) => ({
        size: "small",
        type: "button",
        text: true,
        severity: isActive ? "contrast" : undefined,
        "aria-pressed": isActive,
        className: btnClassnames,
    });

    const btnClassnames = "p-2 w-8 h-8 text-sm"

    const startContent = (
        <div className="flex flex-wrap justify-end gap-1 items-center">
            <Dropdown
                value={getActiveHeadingLevel(editor)}
                options={HEADING_OPTIONS}
                itemTemplate={styledDropdownItemTemplate}
                onChange={e => onHeadingChange(e.value as number)}
                className={`w-[9rem] p-2 h-8`}
                pt={{
                    input: { className: "p-0 text-[11px]" },
                    itemLabel: { className: "tiptap" }
                }}
            />
            <Button
                {...btnProps(editor.isActive("bold"))}
                label="B"
                tooltip="Gras"
                aria-label="Gras"
                className={`font-bold ${btnClassnames}`}
                onClick={() => editor.chain().focus().toggleBold().run()}
            />
            <Button
                {...btnProps(editor.isActive("italic"))}
                label="I"
                tooltip="Italique"
                aria-label="Italique"
                className={`italic ${btnClassnames}`}
                onClick={() => editor.chain().focus().toggleItalic().run()}
            />
            <Button
                {...btnProps(editor.isActive("strike"))}
                label="S"
                tooltip="Barré"
                aria-label="Barré"
                className={`line-through ${btnClassnames}`}
                onClick={() => editor.chain().focus().toggleStrike().run()}
            />
            <Button
                {...btnProps(editor.isActive("bulletList"))}
                icon="pi pi-list"
                tooltip="Liste à puces"
                aria-label="Liste à puces"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
            />

            <Button
                {...btnProps(editor.isActive("orderedList"))}
                label="1."
                tooltip="Liste numérotée"
                aria-label="Liste numérotée"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
            />

            <Button
                {...btnProps(editor.isActive("taskList"))}
                icon="pi pi-check-square"
                tooltip="Checklist"
                aria-label="Checklist"
                onClick={() => editor.chain().focus().toggleTaskList().run()}
            />

            <Button
                {...btnProps(editor.isActive("codeBlock"))}
                icon="pi pi-code"
                tooltip="Bloc de code"
                aria-label="Bloc de code"
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            />

            <Button
                {...btnProps(editor.isActive("code"))}
                icon="pi pi-code"
                tooltip="Code inline"
                aria-label="Code inline"
                onClick={() => editor.chain().focus().toggleCode().run()}
            />

            <Button
                {...btnProps(editor.isActive("blockquote"))}
                label="❝"
                tooltip="Citation"
                aria-label="Citation"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
            />

            <Button
                {...btnProps(editor.isActive("horizontalRule"))}
                label="—"
                tooltip="Séparateur"
                aria-label="Séparateur"
                onClick={() => editor.chain().focus().setHorizontalRule().run()}
            />

        </div>
    );

    const endContent = (
        <div className="flex gap-1">
            <Button
                type="button"
                icon="pi pi-undo"
                text
                disabled={!editor.can().chain().focus().undo().run()}
                tooltip="Annuler"
                aria-label="Annuler"
                className={btnClassnames}
                onClick={() => editor.chain().focus().undo().run()}
            />

            <Button
                type="button"
                icon="pi pi-refresh"
                text
                disabled={!editor.can().chain().focus().redo().run()}
                tooltip="Rétablir"
                aria-label="Rétablir"
                className={btnClassnames}
                onClick={() => editor.chain().focus().redo().run()}
            />
        </div>
    );

    return <Toolbar
        className="p-0 border-none"
        start={startContent}
        end={endContent}
    />;
}