import { useEffect, useRef } from "react";
import { asset } from "../../services/assets";
import { KIND_LABEL } from "./data";
import { GATES, GATE_LINE } from "./journal";
import { BossSprite, ItemSprite } from "./sprites";
import type { BossDefinition, LootDrop } from "./types";

export function BossReferenceList({
  bosses,
  total,
  query,
  selectedId,
  onQuery,
  onSelect,
}: {
  bosses: BossDefinition[];
  total: number;
  query: string;
  selectedId: string;
  onQuery: (query: string) => void;
  onSelect: (id: string) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector(".is-selected");
    if (!list || !(row instanceof HTMLElement)) return;
    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.top < listRect.top) list.scrollTop -= listRect.top - rowRect.top;
    else if (rowRect.bottom > listRect.bottom) list.scrollTop += rowRect.bottom - listRect.bottom;
  }, [selectedId]);

  return (
    <section className="journal-ref" aria-label="Boss reference">
      <header>
        <h3>
          <ListMark />
          Boss Reference
        </h3>
        <b>{total} Bosses</b>
      </header>
      <input aria-label="Search bosses" placeholder="Search bosses..." value={query} onChange={(event) => onQuery(event.target.value)} />
      <div className="journal-ref-list" ref={listRef} role="listbox" aria-label="Bosses">
        {bosses.length === 0 && <p className="journal-empty">No bosses match that search.</p>}
        {bosses.map((boss) => (
          <button
            key={boss.id}
            type="button"
            role="option"
            aria-selected={boss.id === selectedId}
            className={boss.id === selectedId ? "is-selected" : undefined}
            onClick={() => onSelect(boss.id)}
          >
            <BossSprite id={boss.id} />
            <span>{boss.name}</span>
            <em className={`is-${boss.kind}`}>{badge(boss)}</em>
          </button>
        ))}
      </div>
    </section>
  );
}

export function BossDossier({ boss }: { boss: BossDefinition }) {
  const keyDrops = boss.loot.filter((drop) => drop.key);
  const shown = keyDrops.length > 0 ? keyDrops : boss.loot.slice(0, 4);
  const extra = boss.loot.filter((drop) => !shown.includes(drop));
  const gate = GATES.has(boss.id);
  return (
    <article className="journal-dossier" aria-live="polite">
      <header>
        <h3>{boss.name}</h3>
        <Bookmark />
      </header>
      <div className="journal-dossier-face">
        <BossSprite id={boss.id} large />
        <div>
          <p>
            <em className={`is-${boss.kind}`}>{badge(boss)}</em>
            {gate && <em className="is-gate">Progression gate</em>}
          </p>
          {GATE_LINE[boss.id] && <strong>{GATE_LINE[boss.id]}</strong>}
          <span>{boss.description}</span>
        </div>
      </div>
      <div className="journal-dossier-cols">
        <section>
          <h4>Summon</h4>
          {boss.summons.map((summon) => (
            <div key={summon.id} className="journal-summon">
              {summon.bossSprites ? (
                <span className="journal-summon-gallery">
                  {summon.bossSprites.map((id) => (
                    <img key={id} alt="" draggable={false} src={asset(`assets/bosses/${id}.png`)} />
                  ))}
                </span>
              ) : (
                summon.sprite && <ItemSprite folder="summons" id={summon.sprite} />
              )}
              <span>
                <strong>{summon.name}</strong>
                <small>{summon.detail}</small>
              </span>
            </div>
          ))}
        </section>
        <section>
          <h4>Key rewards</h4>
          <div className="journal-keys">
            {shown.map((drop) => (
              <Reward key={drop.id} drop={drop} />
            ))}
          </div>
        </section>
      </div>
      <details className="journal-notes">
        <summary>Notes and full loot</summary>
        <p>{boss.naturalSpawn}</p>
        <ul>
          {boss.unlocks.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {extra.length > 0 && (
          <div className="journal-keys">
            {extra.map((drop) => (
              <Reward key={drop.id} drop={drop} />
            ))}
          </div>
        )}
      </details>
    </article>
  );
}

function Reward({ drop }: { drop: LootDrop }) {
  return (
    <span className="journal-reward" title={drop.note}>
      <ItemSprite folder="drops" id={drop.id} />
      <b>{drop.name}</b>
      <small>
        {drop.tag ? `${drop.tag} ` : ""}
        {drop.chance}
      </small>
    </span>
  );
}

function badge(boss: BossDefinition) {
  if (boss.kind === "world-evil") return "Branch";
  if (boss.kind === "seed") return "Seed";
  if (boss.kind === "main") return "Main";
  return KIND_LABEL[boss.kind];
}

function ListMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7h12M7 12h12M7 17h12" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="4" cy="7" r="1" />
      <circle cx="4" cy="12" r="1" />
      <circle cx="4" cy="17" r="1" />
    </svg>
  );
}

function Bookmark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4h10v16l-5-3-5 3z" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
