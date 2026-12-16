import { useEffect, useMemo, useState } from "react";
import { asset } from "../../services/assets";
import { readJson, writeJson } from "../../services/storage";
import { BackButton } from "../../ui/BackButton";
import { Button } from "../../ui/Button";
import { PageHeader } from "../../ui/PageHeader";
import { Toggle } from "../../ui/Toggle";
import { nextOre } from "./progress";
import { ORE_ITEMS, ORE_STEPS, type OreItem } from "./steps";

const SAVE = "ores-progress.json";

export function OresTool() {
  const [reached, setReached] = useState<string[]>([]);
  const [phase, setPhase] = useState("All");
  const [query, setQuery] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void readJson<string[]>(SAVE, []).then((saved) => {
      const known = new Set(ORE_STEPS.map((step) => step.id));
      setReached(Array.isArray(saved) ? saved.filter((id) => known.has(id)) : []);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => void writeJson(SAVE, reached), 200);
    return () => window.clearTimeout(timer);
  }, [reached, ready]);

  const upcoming = nextOre(reached);
  const matched = useMemo(() => {
    const text = query.trim().toLowerCase();
    return ORE_STEPS.filter((step) => {
      if (phase !== "All" && step.phase !== phase) return false;
      if (!text) return true;
      const pictures = (ORE_ITEMS[step.id] ?? []).map((item) => item.name).join(" ");
      return `${step.name} ${pictures} ${step.found} ${step.pick} ${step.next} ${step.makes.join(" ")}`.toLowerCase().includes(text);
    });
  }, [phase, query]);
  const shown = showCompleted ? matched : matched.filter((step) => !reached.includes(step.id));

  function toggle(id: string) {
    setReached((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <main className="page ores">
      <PageHeader
        title="Ore Progression"
        subtitle="The order to obtain each ore, what it crafts, and what you can mine next"
        leading={<BackButton />}
      />
      <p className="lede">Each world picks one ore from every pair. Mark a tier once you can mine it.</p>
      <section className="ore-banner" aria-live="polite">
        {upcoming ? (
          <>
            <p className="sheet-kicker">Get next</p>
            <h2>{upcoming.order}. {upcoming.name}</h2>
            <p>{upcoming.pick}</p>
            <OrePictures items={ORE_ITEMS[upcoming.id] ?? []} />
          </>
        ) : (
          <>
            <p className="sheet-kicker">Ladder complete</p>
            <h2>Every tier is marked</h2>
            <p>A Luminite pickaxe or the Picksaw mines Lihzahrd Brick.</p>
          </>
        )}
      </section>
      <div className="filters">
        <input value={query} placeholder="Search ores" onChange={(event) => setQuery(event.target.value)} />
        <div className="chips">
          {["All", "Pre-Hardmode", "Hardmode"].map((item) => (
            <button key={item} className={item === phase ? "chip active" : "chip"} onClick={() => setPhase(item)}>
              {item}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <Toggle checked={showCompleted} onChange={setShowCompleted} label="Show completed" />
        <Button variant="secondary" disabled={reached.length === 0} onClick={() => setReached([])}>Reset</Button>
      </div>
      <ol className="ore-list">
        {shown.map((step) => {
          const done = reached.includes(step.id);
          const isNext = upcoming?.id === step.id;
          return (
            <li key={step.id} className={`ore-step${done ? " is-done" : ""}${isNext ? " is-next" : ""}`}>
              <div className="ore-index" aria-hidden="true">{step.order}</div>
              <div className="ore-body">
                <header className="ore-head">
                  <div>
                    <div className="ore-title">
                      <h3>{step.name}</h3>
                      <span className="status-badge status-progress">{step.phase}</span>
                      {isNext && <span className="status-badge status-applied">Next</span>}
                      {done && <span className="status-badge status-maxed">Obtained</span>}
                    </div>
                  </div>
                  <Button variant={done ? "secondary" : "primary"} onClick={() => toggle(step.id)}>
                    {done ? "Clear" : "Mark obtained"}
                  </Button>
                </header>
                <OrePictures items={ORE_ITEMS[step.id] ?? []} />
                <div className="ore-columns">
                  <section>
                    <h4>Where to get it</h4>
                    <p>{step.found}</p>
                    <p>{step.bars}</p>
                    <p><strong>Pick needed.</strong> {step.pick}</p>
                  </section>
                  <section>
                    <h4>What you can make</h4>
                    <ul>
                      {step.makes.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </section>
                  <section>
                    <h4>What you can get next</h4>
                    <p>{step.next}</p>
                  </section>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {shown.length === 0 && (
        <p className="empty-state">
          {matched.length === 0 ? "No ores match that search." : "Marked tiers are hidden. Turn on Show completed to see them."}
        </p>
      )}
    </main>
  );
}

function OrePictures({ items }: { items: readonly OreItem[] }) {
  const groups = [
    ["Ore", items.filter((item) => item.kind === "ore")],
    ["Bar", items.filter((item) => item.kind === "bar")],
  ] as const;
  return (
    <div className="ore-sprites">
      {groups.map(([label, group]) => (
        <div key={label} className="ore-sprite-group">
          <span>{label}</span>
          {group.map((item) => (
            <figure key={item.id} className="ore-sprite">
              <img alt={item.name} draggable={false} src={asset(`assets/ores/${item.id}.png`)} />
              <figcaption>{item.name}</figcaption>
            </figure>
          ))}
        </div>
      ))}
    </div>
  );
}
