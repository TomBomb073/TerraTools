import { useEffect, useMemo, useState } from "react";
import { BackButton } from "../../ui/BackButton";
import tools from "../../data/tools.json";
import { asset } from "../../services/assets";
import { readJson, writeJson } from "../../services/storage";

export interface CatalogTool {
  id: string;
  name: string;
  itemId: number;
  pick: number;
  axe: number;
  hammer: number;
  damage: number;
  speed: number;
  range: number;
  rarity: number;
  sell: number;
  hardmode: boolean;
  kinds: string[];
  multi: boolean;
  acquire: string;
  source: string;
  notes: string;
}

export const CATALOG = tools as CatalogTool[];

type PowerKey = "pick" | "axe" | "hammer";
type SortKey = "order" | "name" | "phase" | "power" | "speed" | "damage" | "range" | "source" | "rarity";

const RARITY_COLOR: Record<number, string> = {
  0: "var(--text-primary)",
  1: "#9696FF",
  2: "#96FF96",
  3: "#FFC896",
  4: "#FF9696",
  5: "#FF96FF",
  6: "#D2A0FF",
  7: "#96FF0A",
  8: "#FFFF0A",
  9: "#05C8FF",
  10: "#FF2864",
  11: "#B428FF",
};

const ACQUIRE = [
  ["all", "All sources"],
  ["Crafted", "Crafted"],
  ["Dropped", "Drop"],
  ["Bought", "NPC"],
  ["Fished", "Fished"],
  ["Found", "Found"],
] as const;

const POWER_NAME: Record<PowerKey, string> = {
  pick: "Pick",
  axe: "Axe",
  hammer: "Hammer",
};

export function ToolCatalog({
  pageId,
  searchPlaceholder,
  powerKey,
  speedLabel,
  maxPower,
  kinds,
  powerStops,
  altarFilter = false,
}: {
  pageId: string;
  searchPlaceholder: string;
  powerKey: PowerKey;
  speedLabel: string;
  maxPower: number;
  kinds: readonly (readonly [string, string])[];
  powerStops: readonly (readonly [number, string])[];
  altarFilter?: boolean;
}) {
  const pageTools = useMemo(() => CATALOG.filter((tool) => tool[powerKey] > 0), [powerKey]);
  const [collected, setCollected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState("All");
  const [kind, setKind] = useState("all");
  const [acquire, setAcquire] = useState("all");
  const [minPower, setMinPower] = useState(0);
  const [altarsOnly, setAltarsOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("order");
  const [ascending, setAscending] = useState(true);

  useEffect(() => {
    void readJson<string[]>("tools-collected.json", []).then(setCollected);
  }, []);

  function toggle(id: string) {
    const next = collected.includes(id) ? collected.filter((item) => item !== id) : [...collected, id];
    setCollected(next);
    void writeJson("tools-collected.json", [...next].sort());
  }

  function sortBy(key: SortKey) {
    if (key === sortKey) setAscending((value) => !value);
    else {
      setSortKey(key);
      setAscending(key === "name" || key === "order" || key === "phase" || key === "source" || key === "speed");
    }
  }

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    const filtered = pageTools.filter((tool) => {
      if (phase === "Pre-Hardmode" && tool.hardmode) return false;
      if (phase === "Hardmode" && !tool.hardmode) return false;
      if (kind === "multi" && !tool.multi) return false;
      if (kind !== "all" && kind !== "multi" && !tool.kinds.includes(kind)) return false;
      if (acquire !== "all" && tool.acquire !== acquire) return false;
      if (tool[powerKey] < minPower) return false;
      if (altarsOnly && tool.hammer < 80) return false;
      if (!text) return true;
      return `${tool.name} ${tool.source} ${tool.notes} ${tool.acquire} ${tool.kinds.join(" ")}`.toLowerCase().includes(text);
    });
    const direction = ascending ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const delta = compare(a, b, sortKey, powerKey) * direction;
      return delta || a.name.localeCompare(b.name);
    });
  }, [pageTools, query, phase, kind, acquire, minPower, altarsOnly, sortKey, ascending, powerKey]);

  const owned = pageTools.filter((tool) => collected.includes(tool.id)).length;

  return (
    <main className="page">
      <div className="row">
        <BackButton />
        <span>{owned} of {pageTools.length} collected</span>
      </div>
      <div className="filters">
        <input value={query} placeholder={searchPlaceholder} onChange={(event) => setQuery(event.target.value)} aria-label={searchPlaceholder} />
        <div className="chips">
          {["All", "Pre-Hardmode", "Hardmode"].map((item) => (
            <button key={item} className={item === phase ? "chip active" : "chip"} onClick={() => setPhase(item)}>
              {item}
            </button>
          ))}
        </div>
        <div className="chips">
          {kinds.map(([id, label]) => (
            <button key={id} className={id === kind ? "chip active" : "chip"} onClick={() => setKind(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="chips">
          {powerStops.map(([value, label]) => (
            <button key={value} className={value === minPower ? "chip active" : "chip"} onClick={() => setMinPower(value)}>
              {label}
            </button>
          ))}
        </div>
        <div className="chips">
          {ACQUIRE.map(([id, label]) => (
            <button key={id} className={id === acquire ? "chip active" : "chip"} onClick={() => setAcquire(id)}>
              {label}
            </button>
          ))}
        </div>
        {altarFilter ? (
          <div className="chips">
            <button className={altarsOnly ? "chip active" : "chip"} onClick={() => setAltarsOnly((value) => !value)}>
              Breaks altars
            </button>
          </div>
        ) : null}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th />
              <th />
              <Header label="Item" column="name" sortKey={sortKey} onSort={sortBy} />
              <Header label="Phase" column="phase" sortKey={sortKey} onSort={sortBy} />
              <Header label="Power" column="power" sortKey={sortKey} onSort={sortBy} />
              <Header label={speedLabel} column="speed" sortKey={sortKey} onSort={sortBy} title="Tool speed in ticks. Lower is faster." />
              <Header label="Damage" column="damage" sortKey={sortKey} onSort={sortBy} />
              <Header label="Range" column="range" sortKey={sortKey} onSort={sortBy} title="Tile range bonus." />
              <Header label="Source" column="source" sortKey={sortKey} onSort={sortBy} />
              <Header label="Rarity" column="rarity" sortKey={sortKey} onSort={sortBy} />
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((tool) => {
              const power = tool[powerKey];
              const color = RARITY_COLOR[tool.rarity] ?? "var(--text-primary)";
              return (
                <tr key={`${pageId}-${tool.id}`}>
                  <td>
                    <input type="checkbox" checked={collected.includes(tool.id)} onChange={() => toggle(tool.id)} aria-label={`Collected ${tool.name}`} />
                  </td>
                  <td><img className="sprite" alt="" src={asset(`assets/tools/${tool.id}.png`)} /></td>
                  <td style={{ color }}>{tool.name}</td>
                  <td>{tool.hardmode ? "Hardmode" : "Pre-Hardmode"}</td>
                  <td className="catalog-power">
                    <span>{power}%</span>
                    <div className="upgrade-progress" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, (power / maxPower) * 100)}%` }} />
                    </div>
                    <Secondary tool={tool} powerKey={powerKey} />
                  </td>
                  <td>{tool.speed}</td>
                  <td>{tool.damage}</td>
                  <td>{formatRange(tool.range)}</td>
                  <td>{tool.source}</td>
                  <td style={{ color }}>{tool.rarity}</td>
                  <td>{tool.notes}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function Secondary({ tool, powerKey }: { tool: CatalogTool; powerKey: PowerKey }) {
  const extras = (["pick", "axe", "hammer"] as const)
    .filter((key) => key !== powerKey && tool[key] > 0)
    .map((key) => `${POWER_NAME[key]} ${tool[key]}%`);
  if (extras.length === 0) return null;
  return <small>{extras.join(" · ")}</small>;
}

function formatRange(value: number) {
  if (value > 0) return `+${value}`;
  return String(value);
}

function compare(a: CatalogTool, b: CatalogTool, sortKey: SortKey, powerKey: PowerKey) {
  if (sortKey === "order" || sortKey === "phase") {
    return Number(a.hardmode) - Number(b.hardmode) || a[powerKey] - b[powerKey] || b.speed - a.speed;
  }
  if (sortKey === "name" || sortKey === "source") return a[sortKey].localeCompare(b[sortKey]);
  if (sortKey === "power") return a[powerKey] - b[powerKey];
  return a[sortKey] - b[sortKey];
}

function Header({ label, column, sortKey, onSort, title }: { label: string; column: SortKey; sortKey: SortKey; onSort: (key: SortKey) => void; title?: string }) {
  return <th onClick={() => onSort(column)} title={title}>{label}{sortKey === column ? " •" : ""}</th>;
}
