import { lazy, Suspense } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { SecretsProvider } from "./services/secrets";
import { SettingsProvider } from "./services/settings";
import { FeedbackPage } from "./shell/FeedbackPage";
import { Home } from "./shell/Home";
import { SettingsPage } from "./shell/SettingsPage";
import { SecretsGate } from "./shell/SecretsGate";
import { Shell } from "./shell/Shell";
import { AnglerQuestTool } from "./tools/angler/AnglerQuestTool";
import { BossProgressTool } from "./tools/bosses/BossProgressTool";
import { ConsumablesTool } from "./tools/consumables/ConsumablesTool";
import { DpsTool } from "./tools/dps/DpsTool";
import { FishingTool } from "./tools/fishing/FishingTool";
import { AxesTool } from "./tools/axes/AxesTool";
import { HammersTool } from "./tools/hammers/HammersTool";
import { HooksTool } from "./tools/hooks/HooksTool";
import { PicksTool } from "./tools/picks/PicksTool";
import { RodsTool } from "./tools/rods/RodsTool";
import { HousingTool } from "./tools/housing/HousingTool";
import { OresTool } from "./tools/ores/OresTool";
import { PotionsTool } from "./tools/potions/PotionsTool";

const RedFalconTool = lazy(() => import("./tools/redFalcon/RedFalconTool"));

export function App() {
  return (
    <SettingsProvider>
      <SecretsProvider>
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route path="tools/fishing" element={<FishingTool />} />
            <Route path="tools/housing" element={<HousingTool />} />
            <Route path="tools/hooks" element={<HooksTool />} />
            <Route path="tools/rods" element={<RodsTool />} />
            <Route path="tools/picks" element={<PicksTool />} />
            <Route path="tools/axes" element={<AxesTool />} />
            <Route path="tools/hammers" element={<HammersTool />} />
            <Route path="tools/angler-quests" element={<AnglerQuestTool />} />
            <Route path="tools/bosses" element={<BossProgressTool />} />
            <Route path="tools/consumables" element={<ConsumablesTool />} />
            <Route path="tools/ores" element={<OresTool />} />
            <Route path="tools/potions" element={<PotionsTool />} />
            <Route path="tools/dps" element={<SecretsGate><DpsTool /></SecretsGate>} />
            <Route path="tools/red-falcon" element={<Suspense fallback={<p className="falcon-read">READING DISK...</p>}><RedFalconTool /></Suspense>} />
          </Route>
        </Routes>
      </HashRouter>
      </SecretsProvider>
    </SettingsProvider>
  );
}
