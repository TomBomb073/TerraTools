import { memo } from "react";
import { asset } from "../../services/assets";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { StatusBadge } from "../../ui/StatusBadge";
import { Toggle } from "../../ui/Toggle";
import { Tooltip } from "../../ui/Tooltip";
import { BOOSTS, type Boost, type UpgradeState, type Used, isFinished, upgradeState, usedCount } from "./progress";

const STATUS_LABEL: Record<Exclude<UpgradeState, "available">, string> = {
  progress: "In progress",
  applied: "Applied",
  maxed: "Maxed",
  locked: "Requires 400 HP",
};

export function UpgradeTracker({
  used,
  hasCharacter,
  hideUsed,
  onHideUsed,
  onAdd,
  onRemove,
}: {
  used: Used;
  hasCharacter: boolean;
  hideUsed: boolean;
  onHideUsed: (value: boolean) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const shown = BOOSTS.filter((item) => !(hideUsed && isFinished(item, used)));
  return (
    <section className="tracker" aria-label="Permanent upgrades">
      <header className="tracker-head">
        <div>
          <h3>Permanent upgrades</h3>
          <p>{shown.length} of {BOOSTS.length} shown</p>
        </div>
        <Toggle checked={hideUsed} onChange={onHideUsed} label="Hide used" />
      </header>
      <div className="tracker-scroll">
        {shown.length === 0 ? (
          <EmptyState>Everything on this list is used.</EmptyState>
        ) : (
          shown.map((item) => (
            <UpgradeRow
              key={item.id}
              item={item}
              count={usedCount(used, item.id)}
              state={upgradeState(item, used)}
              hasCharacter={hasCharacter}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          ))
        )}
      </div>
    </section>
  );
}

const UpgradeRow = memo(function UpgradeRow({
  item,
  count,
  state,
  hasCharacter,
  onAdd,
  onRemove,
}: {
  item: Boost;
  count: number;
  state: UpgradeState;
  hasCharacter: boolean;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const done = state === "applied" || state === "maxed";
  const locked = state === "locked";
  return (
    <article className={`upgrade${done ? " is-done" : ""}${locked ? " is-locked" : ""}`}>
      <Tooltip content={<><strong>{item.name}</strong><p>{item.effect}</p><p>{item.source}</p></>}>
        <span className="upgrade-icon">
          <img alt="" src={asset(`assets/consumables/${item.id}.png`)} />
        </span>
      </Tooltip>
      <div className="upgrade-copy">
        <div className="upgrade-title">
          <strong>{item.name}</strong>
          {item.maximum > 1 && <span className="upgrade-count">{count} / {item.maximum}</span>}
          {state !== "available" && <StatusBadge tone={state}>{STATUS_LABEL[state]}</StatusBadge>}
        </div>
        <p>{item.effect}</p>
        {item.maximum > 1 && (
          <div className="upgrade-progress" aria-hidden="true">
            <span style={{ width: `${(count / item.maximum) * 100}%` }} />
          </div>
        )}
      </div>
      <div className="upgrade-actions">
        {count > 0 && (
          <Button variant="secondary" disabled={!hasCharacter} onClick={() => onRemove(item.id)}>Remove</Button>
        )}
        {!done && (
          <Button disabled={!hasCharacter || locked} onClick={() => onAdd(item.id)}>
            {locked ? "Locked" : "Add"}
          </Button>
        )}
      </div>
    </article>
  );
});
