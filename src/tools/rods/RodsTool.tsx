import { useEffect, useMemo, useState } from "react";
import { BackButton } from "../../ui/BackButton";
import rods from "../../data/rods.json";
import { asset } from "../../services/assets";
import { readJson, writeJson } from "../../services/storage";

interface Rod {
  id: string;
  name: string;
  aliases: string[];
  phase: string;
  order: number;
  acquire: string;
  source: string;
  power: number;
  velocity: number;
  lava: string;
  sell: number;
  rarity: number;
  notes: string;
}

const RODS = rods as Rod[];
type SortKey = "order" | "name" | "phase" | "source" | "power" | "velocity" | "sell" | "rarity";

const RARITY_COLOR: Record<number, string> = {
  0: "var(--text-primary)",
  1: "#9696FF",
  2: "#96FF96",
  3: "#FFC896",
};

const ACQUIRE = [
  ["all", "All sources"],
  ["crafted", "Crafted"],
  ["chest", "Chest or crate"],
  ["drop", "Drop"],
  ["shop", "NPC"],
  ["angler", "Angler"],
] as const;

const LAVA = [
  ["all", "Any lava"],
  ["Inherent", "Lava rod"],
  ["Gear or bait", "Needs gear or bait"],
] as const;

export function RodsTool() {
  const [collected, setCollected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState("All");
  const [acquire, setAcquire] = useState("all");
  const [lava, setLava] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("order");
  const [ascending, setAscending] = useState(true);

  useEffect(() => {
    void readJson<string[]>("rods-collected.json", []).then(setCollected);
  }, []);

  function toggle(id: string) {
    const next = collected.includes(id) ? collected.filter((item) => item !== id) : [...collected, id];
    setCollected(next);
    void writeJson("rods-collected.json", [...next].sort());
  }

  function sortBy(key: SortKey) {
    if (key === sortKey) setAscending((value) => !value);
    else {
      setSortKey(key);
      setAscending(key === "name" || key === "order" || key === "phase" || key === "source");
    }
  }

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    const filtered = RODS.filter((rod) => {
      if (phase !== "All" && rod.phase !== phase) return false;
      if (acquire !== "all" && rod.acquire !== acquire) return false;
      if (lava !== "all" && rod.lava !== lava) return false;
      if (!text) return true;
      return `${rod.name} ${rod.aliases.join(" ")} ${rod.source} ${rod.notes} ${rod.phase} ${rod.lava}`.toLowerCase().includes(text);
    });
    const direction = ascending ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      if (left < right) return -1 * direction;
      if (left > right) return 1 * direction;
      return a.order - b.order;
    });
  }, [query, phase, acquire, lava, sortKey, ascending]);

  return (
    <main className="page">
      <div className="row">
        <BackButton />
        <span>{collected.length} of {RODS.length} collected</span>
      </div>
      <div className="filters">
        <input value={query} placeholder="Search rods" onChange={(event) => setQuery(event.target.value)} />
        <div className="chips">
          {["All", "Pre-Hardmode", "Hardmode"].map((item) => (
            <button key={item} className={item === phase ? "chip active" : "chip"} onClick={() => setPhase(item)}>
              {item}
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
        <div className="chips">
          {LAVA.map(([id, label]) => (
            <button key={id} className={id === lava ? "chip active" : "chip"} onClick={() => setLava(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th />
              <th />
              <Header label="Item" column="name" sortKey={sortKey} onSort={sortBy} />
              <Header label="Phase" column="phase" sortKey={sortKey} onSort={sortBy} />
              <Header label="Source" column="source" sortKey={sortKey} onSort={sortBy} />
              <Header label="Power" column="power" sortKey={sortKey} onSort={sortBy} />
              <Header label="Velocity" column="velocity" sortKey={sortKey} onSort={sortBy} />
              <th>Lava</th>
              <Header label="Sell" column="sell" sortKey={sortKey} onSort={sortBy} />
              <Header label="Rarity" column="rarity" sortKey={sortKey} onSort={sortBy} />
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((rod) => (
              <tr key={rod.id}>
                <td>
                  <input type="checkbox" checked={collected.includes(rod.id)} onChange={() => toggle(rod.id)} aria-label={`Collected ${rod.name}`} />
                </td>
                <td><img className="sprite" alt="" src={asset(`assets/rods/${rod.id}.png`)} /></td>
                <td style={{ color: RARITY_COLOR[rod.rarity] }}>{rod.name}</td>
                <td>{rod.phase}</td>
                <td>{rod.source}</td>
                <td>{rod.power}%</td>
                <td>{rod.velocity}</td>
                <td>{rod.lava}</td>
                <td>{rod.sell}</td>
                <td style={{ color: RARITY_COLOR[rod.rarity] }}>{rod.rarity}</td>
                <td>{rod.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function Header({ label, column, sortKey, onSort }: { label: string; column: SortKey; sortKey: SortKey; onSort: (key: SortKey) => void }) {
  return <th onClick={() => onSort(column)}>{label}{sortKey === column ? " •" : ""}</th>;
}
