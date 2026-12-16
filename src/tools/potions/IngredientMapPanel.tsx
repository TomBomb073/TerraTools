import { potionById } from "./catalog";
import { ItemSprite } from "./sprites";
import type { OverlapNode, PotionFocus } from "./types";

export function IngredientMapPanel({
  nodes,
  focus,
  onFocusIngredient,
  onFocusPotion,
}: {
  nodes: OverlapNode[];
  focus: PotionFocus;
  onFocusIngredient: (ingredientId: string) => void;
  onFocusPotion: (potionId: string) => void;
}) {
  const shared = nodes.filter((node) => node.potionIds.length > 1);
  const single = nodes.filter((node) => node.potionIds.length === 1);
  if (nodes.length === 0) {
    return <p className="empty-state">No recipes match that search.</p>;
  }
  return (
    <div className="potion-map">
      <p className="potion-meta">Shared ingredients in this view. Choose one to highlight its potions, or choose a potion to see what it draws from.</p>
      {shared.length === 0 ? (
        <p className="empty-state">None of these recipes share an ingredient.</p>
      ) : (
        <div className="potion-map-list">
          {shared.map((node) => (
            <MapNode key={node.id} node={node} focus={focus} onFocusIngredient={onFocusIngredient} onFocusPotion={onFocusPotion} />
          ))}
        </div>
      )}
      {single.length > 0 && (
        <details className="potion-singles">
          <summary>Used by one recipe ({single.length})</summary>
          <div className="potion-map-list">
            {single.map((node) => (
              <MapNode key={node.id} node={node} focus={focus} onFocusIngredient={onFocusIngredient} onFocusPotion={onFocusPotion} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function MapNode({
  node,
  focus,
  onFocusIngredient,
  onFocusPotion,
}: {
  node: OverlapNode;
  focus: PotionFocus;
  onFocusIngredient: (ingredientId: string) => void;
  onFocusPotion: (potionId: string) => void;
}) {
  const linked = focus?.kind === "ingredient"
    ? focus.id === node.id
    : focus?.kind === "potion"
      ? node.potionIds.includes(focus.id)
      : false;
  const dimmed = Boolean(focus) && !linked;
  return (
    <article className={`potion-node${linked ? " is-linked" : ""}${dimmed ? " is-dim" : ""}`}>
      <button type="button" className="potion-node-head" onClick={() => onFocusIngredient(node.id)}>
        <ItemSprite id={node.id} />
        <span>
          <strong>{node.name}</strong>
          <small>
            Used in {node.potionIds.length} {node.potionIds.length === 1 ? "recipe" : "recipes"}
            {node.planCount > 0 ? ` · ${node.planCount} in this plan` : ""}
          </small>
        </span>
      </button>
      <div className="potion-links">
        {node.potionIds.map((id) => {
          const recipe = potionById(id);
          const active = focus?.kind === "potion" && focus.id === id;
          return (
            <button key={id} type="button" className={active ? "chip active" : "chip"} onClick={() => onFocusPotion(id)}>
              <ItemSprite id={id} />
              {recipe?.name.replace(/ Potion$/, "") ?? id}
            </button>
          );
        })}
      </div>
    </article>
  );
}
