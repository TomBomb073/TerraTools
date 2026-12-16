import { asset } from "../../services/assets";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { Tooltip } from "../../ui/Tooltip";
import { BOOSTS, BOOST_BY_ID, type Used, health, isFinished, mana, usedCount } from "./progress";

const BUFF_TOTAL = BOOSTS.filter((item) => item.kind === "buff").length;

export function CharacterSheet({
  name,
  used,
  onCreate,
}: {
  name: string | null;
  used: Used;
  onCreate: () => void;
}) {
  if (!name) {
    return (
      <section className="sheet" aria-label="Character sheet">
        <div className="sheet-identity">
          <div className="sheet-avatar" aria-hidden="true">?</div>
          <div>
            <p className="sheet-kicker">Character sheet</p>
            <h3>No character yet</h3>
            <p className="sheet-note">Create a character to track permanent health, mana, and buffs.</p>
          </div>
        </div>
        <div className="sheet-body">
          <Button onClick={onCreate}>New Character</Button>
        </div>
      </section>
    );
  }

  const hp = health(used);
  const mp = mana(used);
  const buffs = BOOSTS.filter((item) => item.kind === "buff" && isFinished(item, used));
  const finished = BOOSTS.filter((item) => isFinished(item, used)).length;
  const tiles = [
    { label: "Life Crystals", value: usedCount(used, "life_crystal"), max: BOOST_BY_ID.life_crystal.maximum },
    { label: "Mana Crystals", value: usedCount(used, "mana_crystal"), max: BOOST_BY_ID.mana_crystal.maximum },
    { label: "Life Fruit", value: usedCount(used, "life_fruit"), max: BOOST_BY_ID.life_fruit.maximum },
    { label: "Buffs", value: buffs.length, max: BUFF_TOTAL },
  ];

  return (
    <section className="sheet" aria-label={`${name} character sheet`}>
      <div className="sheet-identity">
        <div className="sheet-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "?"}</div>
        <div>
          <p className="sheet-kicker">Character sheet</p>
          <h3>{name}</h3>
          <p className="sheet-note">{finished} of {BOOSTS.length} permanent upgrades applied</p>
        </div>
      </div>
      <div className="sheet-body">
        <div className="stat-stack">
          <StatBar label="HP" value={hp} max={500} tone="hp" />
          <StatBar label="Mana" value={mp} max={200} tone="mana" />
        </div>
        <div>
          <h4>Permanent unlocks</h4>
          <div className="unlock-grid">
            {tiles.map((tile) => (
              <div key={tile.label} className="unlock-tile">
                <span>{tile.label}</span>
                <strong>{tile.value} / {tile.max}</strong>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h4>Buffs</h4>
          {buffs.length === 0 ? (
            <EmptyState>No permanent buffs applied yet</EmptyState>
          ) : (
            <div className="buff-grid">
              {buffs.map((item) => (
                <Tooltip key={item.id} content={<><strong>{item.name}</strong><p>{item.effect}</p></>}>
                  <img alt={item.name} src={asset(`assets/consumables/${item.id}.png`)} />
                </Tooltip>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function StatBar({ label, value, max, tone }: { label: string; value: number; max: number; tone: "hp" | "mana" }) {
  const width = `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
  return (
    <div className={`stat stat-${tone}`}>
      <div className="stat-label">
        <span>{label}</span>
        <strong>{value} / {max}</strong>
      </div>
      <div className="stat-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
        <div className="stat-fill" style={{ width }} />
      </div>
    </div>
  );
}
