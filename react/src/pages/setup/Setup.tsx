import { SelectButton } from "primereact/selectbutton";
import { PageTemplate } from "../PageTemplate";
import NatureSetupCard from "./components/NatureSetupCard";
import PosteSetupCard from "./components/PosteSetupCard";

const SECTION_OPTIONS = [
    { label: "Natures", value: "natures" },
    { label: "Postes", value: "postes" },
];

export default function Setup() {
    const scrollTo = (id: string) => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    };

    return (
        <PageTemplate pageTitle="Configuration">
            <div className="mx-auto flex max-w-3xl flex-col gap-4">
                <div className="sticky top-0 z-10 -mx-2 bg-surface-0 px-2 py-2">
                    <SelectButton
                        options={SECTION_OPTIONS}
                        onChange={(e) => { if (e.value) scrollTo(e.value); }}
                        allowEmpty
                    />
                </div>

                <section id="natures">
                    <NatureSetupCard />
                </section>

                <section id="postes">
                    <PosteSetupCard />
                </section>
            </div>
        </PageTemplate>
    );
}
