import { Button } from "primereact/button";
import { KANBAN_TASK_PRIORITIES, type KanbanTaskPriority } from "@chocosous/shared";
import { useRef, useState } from "react";
import { OverlayPanel } from "primereact/overlaypanel";
import { ListBox } from "primereact/listbox";
import PriorityFlag from "./PriorityFlag";
import { getPriorityColor, getPriorityLabel } from "./priorityUtils";
import { SelectItem } from "primereact/selectitem";

interface PriorityFlagSelectProps {
    priority: KanbanTaskPriority,
    onChange: (priority: KanbanTaskPriority) => void
}

export default function PriorityFlagSelect({ priority, onChange }: PriorityFlagSelectProps) {

    const op = useRef<OverlayPanel>(null);
    const [showMenu, setShowMenu] = useState(false);

    const menuData: SelectItem[] = KANBAN_TASK_PRIORITIES.map(v => {
        return {
            label: getPriorityLabel(v),
            value: v
        } as SelectItem
    })

    return (
        <>
            <Button
                icon="pi pi-flag-fill"
                text rounded
                aria-label={`Priorité : ${getPriorityLabel(priority)}`}
                tooltip={`Priorité : ${getPriorityLabel(priority)}`}
                size="small"
                className="w-6 h-6 p-4"
                style={{ color: getPriorityColor(priority) }}
                onClick={(e) => {
                    setShowMenu(!showMenu);
                    op.current?.toggle(e);
                }}
            />
            <OverlayPanel ref={op}>
                <ListBox
                    className="border-0 text-xs"
                    value={priority}
                    onChange={v => {
                        v.value && onChange(v.value)
                        op.current?.hide();
                    }}
                    options={menuData}
                    itemTemplate={option => <PriorityFlag priority={option.value} />}
                    pt={{
                        list: { className: "flex gap-2" },
                    }}
                />
            </OverlayPanel>
        </>
    )
}