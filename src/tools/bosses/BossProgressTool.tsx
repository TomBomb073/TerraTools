import { useMemo, useState } from "react";
import { BOSS_SOURCE, BOSSES, bossById, filterBosses } from "./data";
import { BossDossier, BossReferenceList } from "./BossReference";
import { JournalFrame, JournalHero, JournalLegend, JournalTabs, type JournalTab } from "./journal";
import { JournalOverview } from "./JournalOverview";
import { BossListView, MilestonesView, ProgressionOrderView, RewardsView } from "./JournalViews";
import type { BossPick } from "./nodes";
import type { BossFilter } from "./types";

const LINKED: string[][] = [
  ["eye-of-cthulhu", "eater-of-worlds", "brain-of-cthulhu", "skeletron", "wall-of-flesh"],
  ["the-destroyer", "the-twins", "skeletron-prime"],
  ["plantera", "golem"],
  ["lunatic-cultist", "solar-pillar", "vortex-pillar", "nebula-pillar", "stardust-pillar", "moon-lord"],
];

const COPY: Record<JournalTab, { title: string; blurb: string }> = {
  overview: {
    title: "Boss Progression Overview",
    blurb: "Gold is the main road. A branch is one world evil or the other. Purple bosses can be skipped.",
  },
  list: {
    title: "Boss List",
    blurb: "Every boss in this guide. Filters follow the search in Boss Reference.",
  },
  order: {
    title: "Progression Order",
    blurb: "The main road from the surface to Moon Lord. Groups are fought as a set, not a fixed sequence.",
  },
  milestones: {
    title: "Major Milestones",
    blurb: "The four fights that open the next stretch of the world.",
  },
  rewards: {
    title: "Rewards & Drops",
    blurb: "Key loot from each fight. Rates are the wiki's Desktop values.",
  },
};

function linkedIds(id: string): Set<string> {
  return new Set(LINKED.find((group) => group.includes(id)) ?? [id]);
}

export function BossProgressTool() {
  const [tab, setTab] = useState<JournalTab>("overview");
  const [selectedId, setSelectedId] = useState("eye-of-cthulhu");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<BossFilter>("all");
  const selected = bossById(selectedId) ?? BOSSES[0];
  const visible = useMemo(() => filterBosses(filter, query), [filter, query]);
  const pick: BossPick = {
    selectedId: selected.id,
    linked: linkedIds(selected.id),
    narrowing: filter !== "all" || query.trim().length > 0,
    filter,
    query,
    onSelect: setSelectedId,
  };
  const copy = COPY[tab];

  return (
    <main className="page bosses">
      <JournalHero />
      <JournalTabs tab={tab} onChange={setTab} />
      <div className="journal-layout">
        <JournalFrame tab={tab} title={copy.title} blurb={copy.blurb} extra={tab === "overview" ? <JournalLegend /> : undefined}>
          {tab === "overview" && <JournalOverview pick={pick} />}
          {tab === "list" && <BossListView bosses={visible} filter={filter} onFilter={setFilter} pick={pick} />}
          {tab === "order" && <ProgressionOrderView pick={pick} />}
          {tab === "milestones" && <MilestonesView pick={pick} />}
          {tab === "rewards" && <RewardsView pick={pick} />}
        </JournalFrame>
        <aside className="journal-column">
          <BossReferenceList bosses={visible} total={BOSSES.length} query={query} selectedId={selected.id} onQuery={setQuery} onSelect={setSelectedId} />
          <BossDossier boss={selected} />
        </aside>
      </div>
      <p className="boss-source">Source: {BOSS_SOURCE}. Drop rates are the wiki's Desktop values. Expert+ marks items that do not drop on Classic.</p>
    </main>
  );
}
