import type { SeerrStatus } from "@chocosous/shared";
import { Tag } from "primereact/tag";

interface StatusDisplay {
    label: string;
    severity: "success" | "info" | "warning" | "danger" | "secondary";
    icon: string;
}

const STATUS_DISPLAY: Record<SeerrStatus, StatusDisplay> = {
    pending: { label: "Demandé", severity: "secondary", icon: "pi pi-clock" },
    processing: { label: "En cours", severity: "info", icon: "pi pi-spin pi-spinner" },
    partial: { label: "Partiel", severity: "warning", icon: "pi pi-minus-circle" },
    available: { label: "Disponible", severity: "success", icon: "pi pi-check-circle" },
    failed: { label: "Échoué", severity: "danger", icon: "pi pi-times-circle" },
};

interface SeerrStatusTagProps {
    status: SeerrStatus;
}

export default function SeerrStatusTag({ status }: SeerrStatusTagProps) {
    const display = STATUS_DISPLAY[status];
    return <Tag value={display.label} severity={display.severity} icon={display.icon} />;
}
