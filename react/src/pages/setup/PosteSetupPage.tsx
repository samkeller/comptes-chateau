import { PageTemplate } from "../PageTemplate";
import PosteSetupCard from "./components/PosteSetupCard";
import { useAccountId } from "../../hooks/useAccountId";

export default function PosteSetupPage() {
    const accountId = useAccountId();

    return (
        <PageTemplate pageTitle="Postes">
            <PosteSetupCard accountId={accountId} />
        </PageTemplate>
    );
}
