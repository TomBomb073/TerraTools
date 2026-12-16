import { useState } from "react";
import { BackButton } from "../../ui/BackButton";
import { PageHeader } from "../../ui/PageHeader";
import { Tooltip } from "../../ui/Tooltip";
import {
  ACCESSORY_POOL,
  ACHIEVEMENTS,
  ANGLER_SOURCE,
  BAIT,
  DECORATIONS,
  FIXED_REWARDS,
  POTION_FALLBACK,
  RANDOM_REWARDS,
} from "./data";
import { AnglerIcon } from "./icons";

const BAIT_BAND = [
  { quest: "Q1", value: "~1.17" },
  { quest: "Q25", value: "~3.19" },
  { quest: "Q50", value: "~4.31" },
  { quest: "Q100", value: "~5.58" },
  { quest: "Q150", value: "~6.36" },
  { quest: "Q200", value: "~6.8" },
  { quest: "Q249+", value: "7", guaranteed: true },
];

const MAJOR = [
  { id: "fuzzy-carrot", quest: "Q5", name: "Fuzzy Carrot", kind: "gold", icon: "fuzzy-carrot", note: "Guaranteed mount at quest 5." },
  { id: "angler-hat", quest: "Q10", name: "Angler Hat", kind: "gold", icon: "angler-hat", note: "Guaranteed vanity at quest 10." },
  { id: "angler-vest", quest: "Q15", name: "Angler Vest", kind: "gold", icon: "angler-vest", note: "Guaranteed vanity at quest 15." },
  { id: "angler-pants", quest: "Q20", name: "Angler Pants", kind: "gold", icon: "angler-pants", note: "Guaranteed vanity at quest 20." },
  { id: "bottomless-water-bucket", quest: "Q25", name: "Bottomless Water Bucket", kind: "gold", icon: "bottomless-water-bucket", note: "Guaranteed at quest 25. Also a random reward after quest 11." },
  { id: "golden-fishing-rod", quest: "Q30", name: "Golden Fishing Rod", kind: "gold", icon: "golden-fishing-rod", note: "Guaranteed at quest 30. Enters the random pool after quest 76 at 1/250." },
  { id: "fast-and-fishious", quest: "Q50", name: "Fast and Fishious", kind: "award", icon: "golden-fishing-rod", note: "Achievement for the 50th quest." },
  { id: "golden-rod-random", quest: "Q76", name: "Golden Fishing Rod", kind: "purple", icon: "golden-fishing-rod", note: "Random-pool eligibility. Base chance 1/250. Hardmode is not required." },
  { id: "supreme", quest: "Q200", name: "Supreme Helper Minion", kind: "award", icon: "golden-fishing-rod", note: "Achievement for 200 quests across every character." },
  { id: "full-bait", quest: "Q249+", name: "Full Bait Stack", kind: "gold", icon: "master-bait", note: "From quest 249 on, a bait reward is always 7 bait." },
] as const;

const FIXED_BLURB: Record<string, string> = {
  "fuzzy-carrot": "Guaranteed mount reward",
  "angler-hat": "Guaranteed vanity reward",
  "angler-vest": "Guaranteed vanity reward",
  "angler-pants": "Guaranteed vanity reward",
  "bottomless-water-bucket": "Guaranteed utility reward",
  "golden-fishing-rod": "Guaranteed fishing rod",
};

const SPECIAL = RANDOM_REWARDS.filter((item) => item.id !== "mermaid-set" && item.id !== "fish-costume-set");

export function AnglerQuestTool() {
  const [lit, setLit] = useState<string | null>(null);

  function pick(id: string) {
    setLit((current) => (current === id ? null : id));
    const target =
      id === "full-bait"
        ? document.querySelector(".angler-bait-band")
        : document.getElementById(`angler-${id}`);
    target?.scrollIntoView({ block: "center" });
  }

  return (
    <main className="page angler">
      <PageHeader
        title="Fishing Quest Progression"
        subtitle="Angler milestones, reward unlocks, and fishing quest progression at a glance."
        leading={<BackButton />}
      />

      <section className="angler-stats" aria-label="Highlights">
        <Stat icon="gift" kicker="Guaranteed Rewards" value="6 key milestones" />
        <Stat icon="box" kicker="Major Random Unlocks" value="quests 11, 26, 76" />
        <Stat icon="trophy" kicker="Achievement Track" value="1, 10, 25, 50, 200" />
        <Stat icon="hook" kicker="Bait Progression" value="improves up to 249+" />
      </section>

      <section className="angler-board" aria-label="Fishing quest timeline">
        <header className="angler-board-head">
          <h3>Fishing Quest Timeline</h3>
          <ul className="angler-legend">
            <li><i className="is-gold" /> Guaranteed milestone</li>
            <li><i className="is-purple" /> Random unlock</li>
            <li><i className="is-award" /> Achievement</li>
            <li><i className="is-bait" /> Bait progression</li>
          </ul>
        </header>
        <div className="angler-major">
          {MAJOR.map((node) => (
            <Tooltip key={node.id} content={node.note}>
              <button
                type="button"
                className={`angler-mile is-${node.kind}${lit === node.id ? " is-lit" : ""}`}
                aria-pressed={lit === node.id}
                onClick={() => pick(node.id)}
              >
                <AnglerIcon id={node.icon} label={node.name} />
                <b>{node.quest}</b>
                <span>{node.name}</span>
              </button>
            </Tooltip>
          ))}
        </div>
        <div className="angler-rail" aria-hidden="true">
          <span className="angler-rail-line" />
          <span className="angler-drop is-early">
            <b>Q11</b>
            Special utility pool opens
          </span>
          <span className="angler-drop is-mid">
            <b>Q26</b>
            Hotline Fishing Hook unlocks
          </span>
        </div>
        <div className="angler-bait-strip" aria-label="Average bait by quest count">
          <span className="angler-bait-label">Average bait</span>
          {BAIT_BAND.map((step) => (
            <span key={step.quest} className={step.guaranteed ? "is-end" : undefined}>
              <b>{step.quest}</b>
              {step.guaranteed ? "7 guaranteed" : step.value}
            </span>
          ))}
        </div>
      </section>

      <div className="angler-split">
        <section className="angler-panel" aria-labelledby="angler-guaranteed">
          <h3 id="angler-guaranteed">Guaranteed Rewards</h3>
          <p>Key Angler rewards that are always obtained at these quests.</p>
          <ul className="angler-reward-grid">
            {FIXED_REWARDS.map((reward) => (
              <li key={reward.id} id={`angler-${reward.id}`} className={lit === reward.id ? "is-lit" : undefined}>
                <AnglerIcon id={reward.icon} label={reward.name} />
                <span>
                  <strong>{reward.name}</strong>
                  <em>{FIXED_BLURB[reward.id]}</em>
                </span>
                <b>Quest {reward.quest}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="angler-panel" aria-labelledby="angler-random">
          <h3 id="angler-random">Special Random Rewards</h3>
          <p>Notable items from the ordered random pool. Base chance is 1/p before earlier rows.</p>
          <ul className="angler-reward-grid">
            {SPECIAL.map((reward) => (
              <li key={reward.id} id={`angler-${reward.id === "golden-fishing-rod-random" ? "golden-rod-random" : reward.id}`} className={lit === reward.id || (lit === "golden-rod-random" && reward.id === "golden-fishing-rod-random") ? "is-lit" : undefined}>
                <AnglerIcon id={reward.icon} label={reward.name} />
                <span>
                  <strong>{reward.name}</strong>
                  <em>
                    {reward.minQuest ? `After quest ${reward.minQuest}` : "No quest gate"}
                    {reward.hardmodeOnly ? " · Hardmode" : ""}
                  </em>
                </span>
                <b>{reward.denominator ? `1/${reward.denominator}` : ""}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="angler-split">
        <section className="angler-panel">
          <h3>Accessory & Utility Rewards</h3>
          <p>One shared accessory roll. Owned copies, including upgrades in every loadout, are skipped until all seven are owned.</p>
          <ul className="angler-lines">
            {ACCESSORY_POOL.map((item) => (
              <li key={item.id}>
                <AnglerIcon id={item.icon} label={item.name} />
                <strong>{item.name}</strong>
                <em>From accessory pool</em>
              </li>
            ))}
            <li>
              <AnglerIcon id="mermaid-hair" label="Mermaid set" />
              <strong>Mermaid set</strong>
              <em>1/80 · all 3 pieces</em>
            </li>
            <li>
              <AnglerIcon id="fish-costume-mask" label="Fish Costume set" />
              <strong>Fish Costume set</strong>
              <em>1/80 · all 3 pieces</em>
            </li>
            {POTION_FALLBACK.map((name) => (
              <li key={name}>
                <AnglerIcon id={name.toLowerCase().replace(/ /g, "-")} label={name} />
                <strong>{name}</strong>
                <em>Fallback · 2–5</em>
              </li>
            ))}
          </ul>
        </section>
        <section className="angler-panel">
          <h3>Bait Progression</h3>
          <p>Average bait in a successful bait reward. Quantity climbs until quest 249.</p>
          <ol className={`angler-bait-band${lit === "full-bait" ? " is-lit" : ""}`}>
            {BAIT_BAND.map((step) => (
              <li key={step.quest} className={step.guaranteed ? "is-end" : undefined}>
                <b>{step.quest}</b>
                <span>{step.guaranteed ? "7 guaranteed" : step.value}</span>
              </li>
            ))}
          </ol>
          <h4>Bait types</h4>
          <ul className="angler-types">
            {BAIT.map((bait) => (
              <li key={bait.id}>
                <AnglerIcon id={bait.icon} label={bait.name} />
                <span>
                  <strong>{bait.name}</strong>
                  <em>{"denominator" in bait && bait.denominator ? `Base 1/${bait.denominator}` : "Default if the others miss"}</em>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="angler-split is-bottom">
        <section className="angler-panel">
          <h3>Achievements</h3>
          <ul className="angler-achieve">
            {ACHIEVEMENTS.map((item) => (
              <li
                key={item.name}
                id={item.name === "Fast and Fishious" ? "angler-fast-and-fishious" : item.name.startsWith("Supreme") ? "angler-supreme" : undefined}
                className={(item.name === "Fast and Fishious" && lit === "fast-and-fishious") || (item.name.startsWith("Supreme") && lit === "supreme") ? "is-lit" : undefined}
              >
                <strong>{item.name}</strong>
                <b>{item.quest === 30 ? "Golden rod" : `Quest ${item.quest}`}</b>
                <p>{item.detail}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="angler-panel angler-notes">
          <h3>Important Notes</h3>
          <ul>
            <li>Luck does not affect Angler reward rolls.</li>
            <li>Rewards are checked in order, top to bottom. The first success ends the main reward.</li>
            <li>Some accessory rewards are skipped when a copy, or an upgrade, is already owned.</li>
            <li>Hotline Fishing Hook and Fin Wings are Hardmode only.</li>
            <li>Honey rewards are tied to Bumblebee Tuna. In pre-Hardmode that reward is skipped half the time.</li>
            <li>If nothing else hits, the quest gives 2–5 Fishing, Sonar, or Crate Potions.</li>
            <li>Quest count for rewards is per character. Achievement progress adds every character together.</li>
          </ul>
          <p className="angler-source">
            Rules follow the <a href={ANGLER_SOURCE.wiki}>Official Terraria Wiki</a> Angler page
            ({ANGLER_SOURCE.citedCode}; the wiki’s desktop note is {ANGLER_SOURCE.wikiDesktopNote}).
          </p>
          <details className="angler-more">
            <summary>Decoration rewards</summary>
            <p>After the main item, a decoration can also drop. It is guaranteed from quest 100. One of 19 is chosen:</p>
            <p>{DECORATIONS.join(" · ")}</p>
          </details>
        </section>
      </div>
    </main>
  );
}

function Stat({ icon, kicker, value }: { icon: string; kicker: string; value: string }) {
  return (
    <article className={`angler-stat is-${icon}`}>
      <span aria-hidden="true" />
      <div>
        <b>{kicker}</b>
        <strong>{value}</strong>
      </div>
    </article>
  );
}
