import { useState } from "react";
import { TabPanel, TabView } from "primereact/tabview";
import { PageTemplate } from "../PageTemplate";
import AccountSetupCard from "./components/AccountSetupCard";
import NatureSetupCard from "./components/NatureSetupCard";

export default function Setup() {
    const [activeIndex, setActiveIndex] = useState(0);

    return (
        <PageTemplate pageTitle="Configuration">
            <div className="flex w-full flex-col">
                <TabView activeIndex={activeIndex} onTabChange={(e) => setActiveIndex(e.index)}>
                    <TabPanel header="Comptes">
                        <AccountSetupCard />
                    </TabPanel>
                    <TabPanel header="Natures">
                        <NatureSetupCard />
                    </TabPanel>
                </TabView>
            </div>
        </PageTemplate>
    );
}
