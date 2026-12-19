import { BOSSES, FILTERS, KIND_LABEL, PATH, STAGE_LABEL, bossById } from "./data";
import { GATES, GATE_LINE, KICKER, ROMAN } from "./journal";
import type { BossPick } from "./nodes";
import { BossSprite, ItemSprite } from "./sprites";
import type { BossDefinition, BossFilter, PathCell } from "./types";

export function BossListView({ bosses, filter, onFilter, pick }: { bosses: BossDefinition[]; filter: BossFilter; onFilter: (filter: BossFilter) => void; pick: BossPick }) {
  return (
    <div className="journal-sheet">
      <div className="journal-filters" role="group" aria-label="Boss filters">
        {FILTERS.map((item) => (
          <button key={item.id} type="button" className={filter === item.id ? "is-on" : undefined} aria-pressed={filter === item.id} onClick={() => onFilter(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {bosses.length === 0 && <p className="journal-empty">No bosses match that search.</p>}
      <div className="journal-index" role="listbox" aria-label="Bosses">
        {bosses.map((boss) => (
          <button
            key={boss.id}
            type="button"
            role="option"
            aria-selected={boss.id === pick.selectedId}
            className={boss.id === pick.selectedId ? "is-selected" : undefined}
            onClick={() => pick.onSelect(boss.id)}
          >
            <BossSprite id={boss.id} />
            <span>
              <strong>{boss.name}</strong>
              <small>{boss.summary}</small>
            </span>
            <em className={`is-${boss.kind}`}>{kindBadge(boss)}</em>
            <b>{STAGE_LABEL[boss.stage]}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProgressionOrderView({ pick }: { pick: BossPick }) {
  return (
    <div className="journal-sheet journal-order">
      {PATH.map((stage) => {
        const main = stage.lanes.find((lane) => lane.tone === "main");
        const sides = stage.lanes.filter((lane) => lane.tone !== "main");
        return (
          <section key={stage.id}>
            <header>
              <span className="journal-num">{ROMAN[stage.id]}</span>
              <div>
                <b>{stage.title}</b>
                <small>{KICKER[stage.id]}</small>
              </div>
            </header>
            <ol>
              {main?.cells.map((cell) => (
                <li key={cell.ids.join("-")}>
                  <OrderCell cell={cell} pick={pick} />
                </li>
              ))}
            </ol>
            {sides.length > 0 && (
              <div className="journal-order-notes">
                {sides.map((lane) => (
                  <p key={lane.label} className={`is-${lane.tone}`}>
                    <em>{lane.label}</em>
                    {lane.cells.flatMap((cell) => cell.ids).map((id) => {
                      const boss = bossById(id);
                      if (!boss) return null;
                      return (
                        <button key={id} type="button" className={id === pick.selectedId ? "is-selected" : undefined} onClick={() => pick.onSelect(id)}>
                          <BossSprite id={id} />
                          {boss.name}
                        </button>
                      );
                    })}
                  </p>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function OrderCell({ cell, pick }: { cell: PathCell; pick: BossPick }) {
  const bosses = cell.ids.map((id) => bossById(id)).filter((boss): boss is BossDefinition => Boolean(boss));
  return (
    <div className={`journal-order-step${bosses.length > 1 ? " is-group" : ""}`}>
      {cell.label && <em>{cell.label}</em>}
      <div>
        {bosses.map((boss) => (
          <button key={boss.id} type="button" className={boss.id === pick.selectedId ? "is-selected" : undefined} onClick={() => pick.onSelect(boss.id)}>
            <BossSprite id={boss.id} />
            <span>
              <strong>{boss.name}</strong>
              <small>{boss.summary}</small>
            </span>
            {GATES.has(boss.id) && <b>Gate</b>}
          </button>
        ))}
      </div>
    </div>
  );
}

const MILESTONES = ["wall-of-flesh", "plantera", "lunatic-cultist", "moon-lord"];

export function MilestonesView({ pick }: { pick: BossPick }) {
  return (
    <div className="journal-miles">
      {MILESTONES.map((id) => {
        const boss = bossById(id);
        if (!boss) return null;
        return (
          <button key={id} type="button" className={id === pick.selectedId ? "is-selected" : undefined} onClick={() => pick.onSelect(id)}>
            <BossSprite id={id} large />
            <span>
              <strong>{boss.name}</strong>
              <em>{GATE_LINE[id]}</em>
              <small>{boss.description}</small>
              <b>{boss.unlocks[0]}</b>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function RewardsView({ pick }: { pick: BossPick }) {
  return (
    <div className="journal-sheet journal-rewards">
      {PATH.map((stage) => (
        <section key={stage.id}>
          <h4>
            <span className="journal-num">{ROMAN[stage.id]}</span>
            {stage.title}
          </h4>
          {BOSSES.filter((boss) => boss.stage === stage.id).map((boss) => {
            const drops = boss.loot.filter((drop) => drop.key);
            const shown = drops.length > 0 ? drops : boss.loot.slice(0, 2);
            return (
              <article key={boss.id}>
                <button type="button" className={boss.id === pick.selectedId ? "is-selected" : undefined} onClick={() => pick.onSelect(boss.id)}>
                  <BossSprite id={boss.id} />
                  <strong>{boss.name}</strong>
                </button>
                <div>
                  {shown.map((drop) => (
                    <span key={drop.id} className="journal-reward" title={drop.note}>
                      <ItemSprite folder="drops" id={drop.id} />
                      <b>{drop.name}</b>
                      <small>
                        {drop.tag ? `${drop.tag} ` : ""}
                        {drop.chance}
                      </small>
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function kindBadge(boss: BossDefinition) {
  if (boss.kind === "world-evil") return "Branch";
  if (boss.kind === "seed") return "Seed";
  return KIND_LABEL[boss.kind];
}
