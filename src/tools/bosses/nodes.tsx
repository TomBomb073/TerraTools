import type { ReactNode } from "react";
import { Tooltip } from "../../ui/Tooltip";
import { bossById, bossMatches, KIND_LABEL, STAGE_LABEL } from "./data";
import { GATES } from "./journal";
import { BossSprite } from "./sprites";
import type { BossDefinition, BossFilter, PathCell, PathLane } from "./types";

export interface BossPick {
  selectedId: string;
  linked: Set<string>;
  narrowing: boolean;
  filter: BossFilter;
  query: string;
  onSelect: (id: string) => void;
}

export function MainRail({ cells, climactic, pick }: { cells: PathCell[]; climactic?: boolean; pick: BossPick }) {
  const forkAt = cells.findIndex((cell) => cell.ids.includes("eater-of-worlds") && cell.ids.includes("brain-of-cthulhu"));
  const pieces: Array<{ key: string; node: ReactNode; heavy?: boolean }> = [];
  cells.forEach((cell, index) => {
    const heavy = cell.ids.some((id) => GATES.has(id) && cell.ids.length === 1);
    if (index === forkAt) {
      pieces.push({ key: cell.ids.join("-"), node: <BossBranch cell={cell} pick={pick} /> });
      return;
    }
    if (cell.ids.length > 1) {
      pieces.push({ key: cell.ids.join("-"), node: <BossGroup cell={cell} pick={pick} /> });
      return;
    }
    const boss = bossById(cell.ids[0]);
    if (!boss) return;
    pieces.push({ key: boss.id, heavy, node: <BossNode boss={boss} pick={pick} /> });
  });
  return (
    <div className={`journal-rail-path${climactic ? " is-climactic" : ""}`}>
      {pieces.map((piece, index) => (
        <div key={piece.key} className="journal-step">
          {index > 0 && <span className={`journal-arrow${piece.heavy ? " is-heavy" : ""}`} aria-hidden="true" />}
          {piece.node}
        </div>
      ))}
    </div>
  );
}

export function BossBranch({ cell, pick }: { cell: PathCell; pick: BossPick }) {
  return (
    <div className="journal-branch">
      <span className="journal-branch-stem" aria-hidden="true" />
      <em>{cell.label}</em>
      {cell.ids.map((id) => {
        const boss = bossById(id);
        if (!boss) return null;
        return <BossNode key={id} boss={boss} pick={pick} />;
      })}
      <span className="journal-branch-join" aria-hidden="true" />
    </div>
  );
}

export function BossGroup({ cell, pick }: { cell: PathCell; pick: BossPick }) {
  const pillars = cell.ids.includes("solar-pillar");
  return (
    <div className={`journal-pack${pillars ? " is-pillars" : " is-mechs"}`}>
      <em>{pillars ? "Lunar pillars" : "The mechanical bosses"}</em>
      <div>
        {cell.ids.map((id) => {
          const boss = bossById(id);
          if (!boss) return null;
          return <BossNode key={id} boss={boss} pick={pick} />;
        })}
      </div>
      <span>{cell.label}</span>
    </div>
  );
}

export function SideCluster({ lane, pick }: { lane: PathLane; pick: BossPick }) {
  const ids = lane.cells.flatMap((cell) => cell.ids);
  return (
    <div className={`journal-side is-${lane.tone}`}>
      <span>{lane.label}</span>
      <div>
        {ids.map((id) => {
          const boss = bossById(id);
          if (!boss) return null;
          return <BossNode key={id} boss={boss} pick={pick} />;
        })}
      </div>
    </div>
  );
}

export function BossNode({ boss, pick }: { boss: BossDefinition; pick: BossPick }) {
  const gate = GATES.has(boss.id);
  const climax = boss.id === "moon-lord";
  const selected = boss.id === pick.selectedId;
  const linked = pick.linked.has(boss.id);
  const dimmed = pick.narrowing && !bossMatches(boss, pick.filter, pick.query);
  return (
    <Tooltip content={<NodeTip boss={boss} />}>
      <button
        type="button"
        className={`journal-node is-${boss.kind}${gate ? " is-gate" : ""}${climax ? " is-climax" : ""}${selected ? " is-selected" : ""}${linked ? " is-linked" : " is-quiet"}${dimmed ? " is-dim" : ""}`}
        aria-pressed={selected}
        onClick={() => pick.onSelect(boss.id)}
      >
        <BossSprite id={boss.id} />
        <span>{boss.name}</span>
        {gate && <small>Progression gate</small>}
      </button>
    </Tooltip>
  );
}

function NodeTip({ boss }: { boss: BossDefinition }) {
  return (
    <span className="boss-tip">
      <strong>{boss.name}</strong>
      {STAGE_LABEL[boss.stage]} · {KIND_LABEL[boss.kind]}
      <br />
      {boss.summary}
    </span>
  );
}
