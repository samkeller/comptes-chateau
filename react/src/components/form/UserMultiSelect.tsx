import { MultiSelect, type MultiSelectChangeEvent } from "primereact/multiselect";
import { User } from "@/interfaces/core/User";
import UserAvatar from "@/components/atoms/UserAvatar";

interface UserMultiSelectProps {
    inputId?: string;
    users: User[];
    selectedUserIds: number[];
    onChange: (userIds: number[]) => void;
    className?: string;
    placeholder?: string;
}

export default function UserMultiSelect({ inputId, users, selectedUserIds, onChange, className, placeholder }: UserMultiSelectProps) {
    const selectedUsers = users.filter((u) => selectedUserIds.includes(u.id));

    const handleChange = (e: MultiSelectChangeEvent) => {
        onChange((e.value as User[]).map((u) => u.id));
    };

    return (
        <MultiSelect
            inputId={inputId}
            value={selectedUsers}
            options={users}
            optionLabel="username"
            onChange={handleChange}
            itemTemplate={(user: User) => (
                <div className="flex items-center gap-2">
                    <UserAvatar user={user} size="normal" />
                    <span>{user.username}</span>
                </div>
            )}
            display="chip"
            placeholder={placeholder}
            className={className}
        />
    );
}
