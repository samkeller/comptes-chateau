import { useState } from "react";
import { Card } from "primereact/card";
import { ProgressBar } from "primereact/progressbar";
import { SelectButton } from "primereact/selectbutton";
import { PageTemplate } from "../PageTemplate";
import { useConnectedUser } from "@/context/useConnectedUser";
import { getUserFullProgress } from "@/utils/levelProgress";
import UserAvatar from "@/components/atoms/UserAvatar";
import UserService from "@/services/UserService";
import PushToggleButton from "@/components/push/PushToggleButton";
import PushPreferencesPanel from "@/components/push/PushPreferencesPanel";

const availableAvatarsUrls = import.meta.glob("../../assets/images/avatars/*", {
    eager: true,
    import: "default",
}) as Record<string, string>;

const availableAvatars = Object.keys(availableAvatarsUrls).map((filePath) => {
    const fileName = filePath.split("/").pop() || filePath;
    return { fileName, displayName: fileName.split(".")[0] };
});

const SECTION_OPTIONS = [
    { label: "Profil", value: "profil" },
    { label: "Notifications", value: "notifications" },
];

export default function UserSettingsPage() {
    const { connectedUser, refreshUser } = useConnectedUser();
    const [userService] = useState(() => new UserService());
    const [pushSubscribed, setPushSubscribed] = useState(false);

    const scrollTo = (id: string) => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    };

    const changeUserAvatar = (avatarFileName: string) => {
        userService.changeAvatar(avatarFileName).then(() => refreshUser()).catch(() => {});
    };

    const progress = connectedUser ? getUserFullProgress(connectedUser.totalXp) : null;

    return (
        <PageTemplate pageTitle="Réglages">
            <div className="mx-auto flex max-w-3xl flex-col gap-4">
                <div className="sticky top-0 z-10 -mx-2 bg-surface-0 px-2 py-2">
                    <SelectButton
                        options={SECTION_OPTIONS}
                        onChange={(e) => { if (e.value) scrollTo(e.value); }}
                        allowEmpty
                    />
                </div>

                <section id="profil">
                    <Card title="Profil">
                        {connectedUser && progress && (
                            <div className="flex flex-col gap-5">
                                <div className="flex items-center gap-4">
                                    <UserAvatar user={connectedUser} size="xlarge" />
                                    <div className="flex flex-col gap-1">
                                        <span className="text-lg font-semibold">{connectedUser.username}</span>
                                        <span className="text-sm text-muted-color">
                                            Niveau {progress.level} · {progress.totalXp} XP
                                        </span>
                                        <ProgressBar
                                            value={progress.progressPercent}
                                            showValue={false}
                                            style={{ height: "6px", width: "120px" }}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {availableAvatars.map(({ fileName, displayName }) => (
                                        <button
                                            key={fileName}
                                            aria-label={`Choisir l'avatar ${displayName}`}
                                            aria-pressed={fileName === connectedUser.avatar}
                                            className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border-2 bg-surface-100 transition-colors ${
                                                fileName === connectedUser.avatar
                                                    ? "border-primary"
                                                    : "border-transparent hover:border-surface-300"
                                            }`}
                                            onClick={() => changeUserAvatar(fileName)}
                                        >
                                            <UserAvatar
                                                user={{ id: 0, avatar: fileName, username: displayName, totalXp: 0 }}
                                                size="normal"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </Card>
                </section>

                <section id="notifications">
                    <Card
                        title={
                            <div className="flex items-center justify-between">
                                <span>Notifications push</span>
                                <PushToggleButton onSubscribedChange={setPushSubscribed} />
                            </div>
                        }
                    >
                        <PushPreferencesPanel disabled={!pushSubscribed} />
                    </Card>
                </section>
            </div>
        </PageTemplate>
    );
}
