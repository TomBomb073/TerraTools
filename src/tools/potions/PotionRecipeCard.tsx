import { useState } from "react";
import { BREW_STATIONS, defaultChoices, ingredientName } from "./catalog";
import { HoverDetail } from "./HoverDetail";
import { ItemSprite } from "./sprites";
import type { IngredientChoice, PotionRecipe, PotionSelection } from "./types";
import { MAX_QUANTITY } from "./types";

const STATIONS = BREW_STATIONS.join(" / ");

export function PotionRecipeCard({
  recipe,
  selection,
  linked,
  dimmed,
  onAdd,
  onQuantity,
  onChoice,
  onFocusIngredient,
}: {
  recipe: PotionRecipe;
  selection?: PotionSelection;
  linked: boolean;
  dimmed: boolean;
  onAdd: (choices: Record<string, string>) => void;
  onQuantity: (quantity: number) => void;
  onChoice: (groupId: string, ingredientId: string) => void;
  onFocusIngredient: (ingredientId: string) => void;
}) {
  const [draft, setDraft] = useState(() => defaultChoices(recipe));
  const choices = selection?.choices ?? draft;
  const selected = Boolean(selection);

  function toggle() {
    if (selection) onQuantity(0);
    else onAdd(choices);
  }

  return (
    <HoverDetail className="potion-card-wrap" label={recipe.name} detail={<RecipeDetail recipe={recipe} />}>
      <article
        id={`potion-${recipe.id}`}
        className={`potion-card${selected ? " is-selected" : ""}${linked ? " is-linked" : ""}${dimmed ? " is-dim" : ""}`}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.target === event.currentTarget) toggle();
        }}
        tabIndex={0}
        aria-pressed={selected}
      >
        <header className="potion-card-head">
          <ItemSprite id={recipe.id} />
          <div>
            <h3>{recipe.name}</h3>
            {selected && <p className="potion-meta">In plan · {selection?.quantity}</p>}
          </div>
        </header>
        <p className="potion-effect">{recipe.effect}</p>
        <div className="potion-recipe" onClick={(event) => event.stopPropagation()}>
          {recipe.ingredients.map((item, index) => (
            <RecipeSlot
              key={item.id}
              id={item.id}
              count={item.count}
              leading={index > 0}
              onFocus={() => onFocusIngredient(item.id)}
            />
          ))}
          {(recipe.choices ?? []).map((group) => (
            <ChoiceSlot
              key={group.id}
              group={group}
              selected={choices[group.id] ?? group.options[0]?.id ?? ""}
              onChange={(ingredientId) => {
                if (selection) onChoice(group.id, ingredientId);
                else setDraft((current) => ({ ...current, [group.id]: ingredientId }));
              }}
              onFocus={onFocusIngredient}
            />
          ))}
        </div>
        {selected ? (
          <div className="potion-qty" onClick={(event) => event.stopPropagation()}>
            <button type="button" aria-label={`Decrease ${recipe.name}`} onClick={() => onQuantity((selection?.quantity ?? 1) - 1)}>−</button>
            <input
              aria-label={`${recipe.name} quantity`}
              inputMode="numeric"
              value={selection?.quantity ?? 1}
              onChange={(event) => {
                if (event.target.value.trim() === "") return;
                onQuantity(Number(event.target.value));
              }}
            />
            <button type="button" aria-label={`Increase ${recipe.name}`} onClick={() => onQuantity((selection?.quantity ?? 1) + 1)} disabled={(selection?.quantity ?? 1) >= MAX_QUANTITY}>+</button>
            <button type="button" className="btn btn-ghost" onClick={() => onQuantity(0)}>Remove</button>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary potion-add" onClick={(event) => { event.stopPropagation(); onAdd(choices); }}>
            Add to plan
          </button>
        )}
      </article>
    </HoverDetail>
  );
}

function RecipeDetail({ recipe }: { recipe: PotionRecipe }) {
  return (
    <>
      <h3>{recipe.name}</h3>
      <h4>Effect</h4>
      <p>{recipe.effect}</p>
      <h4>Duration</h4>
      <p>{recipe.minutes} {recipe.minutes === 1 ? "minute" : "minutes"}</p>
      <h4>Recipe</h4>
      <ul className="detail-list">
        {recipe.ingredients.map((item) => (
          <li key={item.id}>
            <ItemSprite id={item.id} />
            <span>{item.count} {ingredientName(item.id)}</span>
          </li>
        ))}
        {(recipe.choices ?? []).map((group) => (
          <li key={group.id}>
            <ItemSprite id={group.options[0]?.id ?? group.id} />
            <span>{group.options.map((option) => `${option.count} ${ingredientName(option.id)}`).join(" or ")}</span>
          </li>
        ))}
      </ul>
      <h4>Crafted at</h4>
      <p>{STATIONS}</p>
      <h4>Category</h4>
      <p>{recipe.bossing ? `${recipe.category} / Bossing` : recipe.category}</p>
      <p className="detail-note">An Alchemy Table has a 1/3 chance to leave each ingredient unspent. These counts are the full recipe.</p>
    </>
  );
}

function RecipeSlot({
  id,
  count,
  leading,
  onFocus,
}: {
  id: string;
  count: number;
  leading: boolean;
  onFocus: () => void;
}) {
  const name = ingredientName(id);
  return (
    <span className="potion-slot">
      {leading && <span className="potion-plus" aria-hidden="true">+</span>}
      <button type="button" className="potion-glyph" onClick={onFocus} aria-label={`Highlight ${name}`}>
        <ItemSprite id={id} />
        <span>{count > 1 ? `${name} ×${count}` : name}</span>
      </button>
    </span>
  );
}

function ChoiceSlot({
  group,
  selected,
  onChange,
  onFocus,
}: {
  group: IngredientChoice;
  selected: string;
  onChange: (ingredientId: string) => void;
  onFocus: (ingredientId: string) => void;
}) {
  return (
    <span className="potion-slot">
      <span className="potion-plus" aria-hidden="true">+</span>
      <label className="potion-glyph">
        <button type="button" onClick={() => onFocus(selected)} aria-label={`Highlight ${ingredientName(selected)}`}>
          <ItemSprite id={selected} />
        </button>
        <select aria-label="Alternate ingredient" value={selected} onChange={(event) => onChange(event.target.value)}>
          {group.options.map((option) => (
            <option key={option.id} value={option.id}>{ingredientName(option.id)}</option>
          ))}
        </select>
      </label>
    </span>
  );
}
