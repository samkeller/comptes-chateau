import { useState } from "react";
import { Password } from "primereact/password";
import { Button } from "primereact/button";
import { Card } from "primereact/card";
import AuthService from "../services/AuthService";
import { useNavigate } from "react-router-dom";
import ChocoChou from "@assets/images/chocochou.png";
import { useGlobalToast } from "../context/useGlobalToast";
import { SelectButton } from "primereact/selectbutton";
import { useConnectedUser } from "../context/useConnectedUser";
import CatsChase from "@/components/atoms/Sprite/CatsChase";
import { useScreen } from "@/hooks/useScreen";
import { Checkbox } from "primereact/checkbox";

export default function AuthPage() {
    const [username, setUsername] = useState<"Gaelle" | "Sam" | "70ul0u53&b3rl10z">("Gaelle");
    const [password, setPassword] = useState("");
    const [rememberDevice, setRememberDevice] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const { isDesktop } = useScreen()
    const [authService] = useState(new AuthService());
    const navigate = useNavigate();
    const showGlobalToast = useGlobalToast();
    const { refreshUser } = useConnectedUser();

    const submit = async () => {
        setLoading(true);
        setError(null);

        try {
            await authService.login(username, password, rememberDevice);
            await refreshUser();
            showGlobalToast({
                severity: "success",
                detail: "Connexion réussie ! 😽",
            });
            navigate("/");
        } catch {
            setError("Identifiants incorrects");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-dvh gap-4 overflow-hidden">
            <Card
                header={
                    <div className="flex justify-center">
                        <img
                            src={ChocoChou}
                            alt="Chat triste"
                            className="w-full rounded-border mb-6"
                            style={{ maxHeight: 260, maxWidth: "80%", objectFit: "cover" }}
                        />
                    </div>
                }
                title="Passer la choco-sécurité"
                className="min-w-30 max-w-180"
            >
                <div className="p-fluid flex flex-col gap-6">
                    <div>
                        <SelectButton
                            value={username}
                            onChange={(e) => setUsername(e.value)}
                            options={["Gaelle", "Sam", "70ul0u53&b3rl10z"]}
                            optionDisabled={v => v === "70ul0u53&b3rl10z"}
                        />
                    </div>
                    <Password
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            setError(null);
                        }}
                        feedback={false}
                        toggleMask
                        placeholder="Mot de passe"
                        onKeyDown={(e) => e.key === "Enter" && submit()}
                    />
                    <div className="flex items-center gap-2">
                        <Checkbox
                            inputId="remember-device"
                            checked={rememberDevice}
                            onChange={(event) => setRememberDevice(Boolean(event.checked))}
                        />
                        <label htmlFor="remember-device">Se souvenir de cet appareil</label>
                    </div>
                    <div className="flex justify-end">
                        <Button
                            label="Connexion"
                            icon="pi pi-lock"
                            onClick={submit}
                            loading={loading}
                        />
                    </div>
                </div>
                <div className="flex flex-row justify-center mt-2">
                    {error && <small className="text-red-500">{error}</small>}
                </div>
            </Card>
            {
                isDesktop && <CatsChase />
            }
        </div>
    );
}
