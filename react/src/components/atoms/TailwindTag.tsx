import { ReactNode } from "react";

interface TailwindTagProps {
    children: ReactNode;
}

export default function TailwindTag({ children }: TailwindTagProps) {
    return (
        <span className="h-[28px] rounded-md bg-surface-0/70 px-2 py-1 text-[11px] font-semibold text-surface-500 flex items-center gap-1">
            {children}
        </span>
    );
}