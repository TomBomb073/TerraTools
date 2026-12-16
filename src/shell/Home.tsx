import { useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { useSecrets } from "../services/secrets";
import { useSettings } from "../services/settings";
import { categories, filterTools, isToolVisible, tools } from "../tools/registry";
import { SectionHeader } from "../ui/SectionHeader";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ToolCard } from "../ui/ToolCard";
import type { HubState } from "./Shell";

export function Home() {
  const { query, category, setCategory } = useOutletContext<HubState>();
  const { variant } = useSettings();
  const secrets = useSecrets();
  const options = categories.filter((item) => item === "All" || tools.some((tool) => tool.category === item && isToolVisible(tool, secrets.enabled)));
  const visible = useMemo(
    () => filterTools(query, category).filter((tool) => isToolVisible(tool, secrets.enabled)),
    [query, category, secrets.enabled],
  );

  return (
    <main>
      <section className="hero">
        <p className="eyebrow">Welcome to TerraTools</p>
        <h2>All your Terraria tools in one place</h2>
        <p>
          Fish, plan housing, compare hooks, follow the ore ladder, plan potion batches
          {secrets.enabled ? ", estimate DPS," : ""}
          {" "}
          and track permanent boosts. Everything here stays on this computer.
        </p>
        {variant.assets?.hero && <img className="theme-decor" alt="" src={variant.assets.hero} />}
      </section>
      <SectionHeader
        title="Tools"
        aside={<SegmentedControl label="Tool category" options={[...options]} value={options.includes(category as typeof options[number]) ? category : "All"} onChange={setCategory} />}
      />
      <div className="tool-grid">
        {visible.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </div>
      {visible.length === 0 && <p className="empty">No tools match that search.</p>}
    </main>
  );
}
