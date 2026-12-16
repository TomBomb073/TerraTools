import { useEffect, useMemo, useState } from "react";
import { BackButton } from "../../ui/BackButton";
import hooks from "../../data/hooks.json";
import { asset } from "../../services/assets";
import { readJson, writeJson } from "../../services/storage";

interface Hook {
  id: string;
  name: string;
  phase: string;
  order: number;
  source: string;
  reach: number;
  velocity: number | null;
  hooks: number;
  latching: string;
  sell: number;
  rarity: number;
  notes: string;
}

const HOOKS = hooks as Hook[];
type SortKey = "order" | "name" | "reach" | "velocity" | "hooks" | "sell" | "rarity";

export function HooksTool() {
  const [collected, setCollected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState("All");
  const [sortKey, setSortKey] = useState<SortKey>("order");
  const [ascending, setAscending] = useState(true);

  useEffect(() => {
    void readJson<string[]>("hooks-collected.json", []).then(setCollected);
  }, []);

  function toggle(id: string) {
    const next = collected.includes(id) ? collected.filter((item) => item !== id) : [...collected, id];
    setCollected(next);
    void writeJson("hooks-collected.json", [...next].sort());
  }

  function sortBy(key: SortKey) {
    if (key === sortKey) setAscending((value) => !value);
    else {
      setSortKey(key);
      setAscending(key === "name" || key === "order");
    }
  }

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    const filtered = HOOKS.filter((hook) => {
      if (phase !== "All" && hook.phase !== phase) return false;
      if (!text) return true;
      return `${hook.name} ${hook.source} ${hook.notes}`.toLowerCase().includes(text);
    });
    const direction = ascending ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const left = a[sortKey] ?? -1;
      const right = b[sortKey] ?? -1;
      if (left < right) return -1 * direction;
      if (left > right) return 1 * direction;
      return a.order - b.order;
    });
  }, [query, phase, sortKey, ascending]);

  return (
    <main className="page">
      <div className="row">
        <BackButton />
        <span>{collected.length} of {HOOKS.length} collected</span>
      </div>
      <div className="filters">
        <input value={query} placeholder="Search hooks" onChange={(event) => setQuery(event.target.value)} />
        <div className="chips">
          {["All", "Pre-Hardmode", "Hardmode"].map((item) => (
            <button key={item} className={item === phase ? "chip active" : "chip"} onClick={() => setPhase(item)}>
              {item}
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
              <th>Source</th>
              <Header label="Reach" column="reach" sortKey={sortKey} onSort={sortBy} />
              <Header label="Velocity" column="velocity" sortKey={sortKey} onSort={sortBy} />
              <Header label="Hooks" column="hooks" sortKey={sortKey} onSort={sortBy} />
              <th>Latching</th>
              <Header label="Sell" column="sell" sortKey={sortKey} onSort={sortBy} />
              <Header label="Rarity" column="rarity" sortKey={sortKey} onSort={sortBy} />
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((hook) => (
              <tr key={hook.id}>
                <td>
                  <input type="checkbox" checked={collected.includes(hook.id)} onChange={() => toggle(hook.id)} aria-label={`Collected ${hook.name}`} />
                </td>
                <td><img className="sprite" alt="" src={asset(`assets/hooks/${hook.id}.png`)} /></td>
                <td>{hook.name}</td>
                <td>{hook.source}</td>
                <td>{hook.reach}</td>
                <td>{hook.velocity ?? "—"}</td>
                <td>{hook.hooks}</td>
                <td>{hook.latching}</td>
                <td>{hook.sell}</td>
                <td>{hook.rarity}</td>
                <td>{hook.notes}</td>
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
