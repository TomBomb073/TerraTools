import { BREW_STATIONS, ingredientName } from "./catalog";
import { HoverDetail } from "./HoverDetail";
import { ItemSprite } from "./sprites";
import type { IngredientNeed, PlanSummary } from "./types";
import { MAX_OWNED, MAX_QUANTITY } from "./types";

const STATIONS = BREW_STATIONS.join(" / ");

export function PotionPlanPanel({
  summary,
  onQuantity,
  onOwned,
  onFocusIngredient,
  onClear,
}: {
  summary: PlanSummary;
  onQuantity: (potionId: string, quantity: number) => void;
  onOwned: (ingredientId: string, owned: number) => void;
  onFocusIngredient: (ingredientId: string) => void;
  onClear: () => void;
}) {
  const empty = summary.recipeCount === 0;
  return (
    <aside className="potion-side">
      <header className="potion-side-head">
        <div>
          <p className="sheet-kicker">Crafting plan</p>
          <h3>Combined batch</h3>
        </div>
        <button type="button" className="btn btn-secondary" disabled={empty} onClick={onClear}>Clear plan</button>
      </header>
      {empty ? (
        <p className="empty-state">Add potions from the recipe grid. Each row shows how close that batch is.</p>
      ) : (
        <>
          <section>
            <h4>Selected potions</h4>
            <ul className="potion-selected">
              {summary.potions.map((row) => (
                <li key={row.recipe.id} className={row.craftable >= row.quantity ? "is-covered" : "is-short"}>
                  <HoverDetail
                    className="potion-summary"
                    label={row.recipe.name}
                    detail={<PotionDetail row={row} onQuantity={onQuantity} />}
                  >
                    <div className="potion-compact" tabIndex={0}>
                      <ItemSprite id={row.recipe.id} />
                      <span className="potion-compact-copy">
                        <strong>{row.recipe.name}</strong>
                        <Meter
                          current={row.craftable}
                          total={row.quantity}
                          decreaseLabel={row.quantity <= 1 ? `Remove ${row.recipe.name}` : `Decrease ${row.recipe.name}`}
                          increaseLabel={`Add ${row.recipe.name}`}
                          increaseDisabled={row.quantity >= MAX_QUANTITY}
                          onDecrease={() => onQuantity(row.recipe.id, row.quantity - 1)}
                          onIncrease={() => onQuantity(row.recipe.id, row.quantity + 1)}
                        />
                      </span>
                    </div>
                  </HoverDetail>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h4>Combined ingredients {summary.shortCount > 0 ? `· ${summary.shortCount} short` : "· covered"}</h4>
            <ul className="potion-needs">
              {summary.ingredients.map((line) => (
                <li key={line.id} className={line.stillNeed === 0 ? "is-covered" : "is-short"}>
                  <HoverDetail
                    className="potion-summary"
                    label={line.name}
                    detail={<IngredientDetail line={line} onOwned={onOwned} />}
                  >
                    <div
                      className="potion-compact"
                      tabIndex={0}
                      role="button"
                      onClick={() => onFocusIngredient(line.id)}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        event.stopPropagation();
                        onFocusIngredient(line.id);
                      }}
                    >
                      <ItemSprite id={line.id} />
                      <span className="potion-compact-copy">
                        <strong>{line.name}</strong>
                        <Meter
                          current={line.owned}
                          total={line.required}
                          decreaseLabel={`Decrease ${line.name}`}
                          increaseLabel={`Increase ${line.name}`}
                          decreaseDisabled={line.owned <= 0}
                          increaseDisabled={line.owned >= MAX_OWNED}
                          onDecrease={() => onOwned(line.id, line.owned - 1)}
                          onIncrease={() => onOwned(line.id, line.owned + 1)}
                        />
                      </span>
                    </div>
                  </HoverDetail>
                </li>
              ))}
            </ul>
          </section>
          <p className="potion-stats">
            {summary.potionTotal} potions · {summary.recipeCount} recipes · {summary.ingredients.length} ingredients
          </p>
        </>
      )}
    </aside>
  );
}

function Meter({
  current,
  total,
  decreaseLabel,
  increaseLabel,
  decreaseDisabled,
  increaseDisabled,
  onDecrease,
  onIncrease,
}: {
  current: number;
  total: number;
  decreaseLabel?: string;
  increaseLabel?: string;
  decreaseDisabled?: boolean;
  increaseDisabled?: boolean;
  onDecrease?: () => void;
  onIncrease?: () => void;
}) {
  const width = total <= 0 ? 0 : Math.min(100, (current / total) * 100);
  return (
    <span className="potion-meter-row">
      <span className="potion-meter" aria-hidden="true"><span style={{ width: `${width}%` }} /></span>
      <span className="potion-fraction">{current} / {total}</span>
      {onDecrease && onIncrease && (
        <span className="potion-meter-step">
          <button
            type="button"
            aria-label={decreaseLabel}
            disabled={decreaseDisabled}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onDecrease();
            }}
          >
            −
          </button>
          <button
            type="button"
            aria-label={increaseLabel}
            disabled={increaseDisabled}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onIncrease();
            }}
          >
            +
          </button>
        </span>
      )}
    </span>
  );
}

function PotionDetail({
  row,
  onQuantity,
}: {
  row: PlanSummary["potions"][number];
  onQuantity: (potionId: string, quantity: number) => void;
}) {
  const { recipe, quantity, craftable, missing } = row;
  return (
    <>
      <h3>{recipe.name}</h3>
      <p className="detail-lead">{recipe.effect}</p>
      <p className="detail-muted">{duration(recipe.minutes)}</p>
      <dl className="detail-pairs">
        <dt>Target</dt>
        <dd>{quantity}</dd>
        <dt>Craftable now</dt>
        <dd>{craftable}</dd>
      </dl>
      <div className="potion-qty">
        <button type="button" aria-label={`Decrease ${recipe.name}`} onClick={() => onQuantity(recipe.id, quantity - 1)}>−</button>
        <input
          aria-label={`${recipe.name} quantity`}
          inputMode="numeric"
          value={quantity}
          onChange={(event) => {
            if (event.target.value.trim() === "") return;
            onQuantity(recipe.id, Number(event.target.value));
          }}
        />
        <button type="button" aria-label={`Increase ${recipe.name}`} disabled={quantity >= MAX_QUANTITY} onClick={() => onQuantity(recipe.id, quantity + 1)}>+</button>
      </div>
      <h4>Missing</h4>
      {missing.length === 0 ? (
        <p>None</p>
      ) : (
        <ul className="detail-list">
          {missing.map((item) => (
            <li key={item.id}>
              <ItemSprite id={item.id} />
              <span>{item.need} {item.name}</span>
            </li>
          ))}
        </ul>
      )}
      <h4>Station</h4>
      <p>{STATIONS}</p>
      <p className="detail-note">An Alchemy Table has a 1/3 chance to leave each ingredient unspent. These counts are the full recipe.</p>
    </>
  );
}

function IngredientDetail({
  line,
  onOwned,
}: {
  line: IngredientNeed;
  onOwned: (ingredientId: string, owned: number) => void;
}) {
  return (
    <>
      <h3>{line.name}</h3>
      <dl className="detail-pairs">
        <dt>Required</dt>
        <dd>{line.required}</dd>
        <dt>Have</dt>
        <dd>
          <input
            aria-label={`${ingredientName(line.id)} owned`}
            inputMode="numeric"
            value={line.owned}
            onChange={(event) => onOwned(line.id, Math.min(MAX_OWNED, Number(event.target.value)))}
          />
        </dd>
        <dt>Still need</dt>
        <dd>{line.stillNeed}</dd>
      </dl>
      <h4>Used by</h4>
      <ul className="detail-list">
        {line.sources.map((source) => (
          <li key={source.potionId}>
            <ItemSprite id={source.potionId} />
            <span>{source.name} ×{source.count}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function duration(minutes: number): string {
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}
