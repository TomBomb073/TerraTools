import { useEffect, useMemo, useState } from "react";
import { readJson, writeJson } from "../../services/storage";
import { BackButton } from "../../ui/BackButton";
import { Button } from "../../ui/Button";
import { Modal } from "../../ui/Modal";
import { PageHeader } from "../../ui/PageHeader";
import { SearchInput } from "../../ui/SearchInput";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { INGREDIENTS, POTIONS, defaultChoices, ingredientName, potionById, recipeUses } from "./catalog";
import { IngredientMapPanel } from "./IngredientMapPanel";
import { PotionPlanPanel } from "./PotionPlanPanel";
import { PotionRecipeCard } from "./PotionRecipeCard";
import { clampOwned, clampQuantity, ingredientOverlap, resolvedStacks, summarize } from "./plan";
import type { PotionFocus, PotionPlan, PotionRecipe } from "./types";
import { CATEGORIES, EMPTY_PLAN, MAX_OWNED } from "./types";

const SAVE = "potion-plan.json";
const SORTS = ["Name", "Longest", "Simplest"];

export function PotionsTool() {
  const [plan, setPlan] = useState<PotionPlan>(EMPTY_PLAN);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [sort, setSort] = useState("Name");
  const [view, setView] = useState("Recipes");
  const [focus, setFocus] = useState<PotionFocus>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    void readJson<PotionPlan>(SAVE, EMPTY_PLAN).then((saved) => {
      setPlan(sanitize(saved));
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => void writeJson(SAVE, plan), 200);
    return () => window.clearTimeout(timer);
  }, [plan, ready]);

  useEffect(() => {
    if (view !== "Recipes" || focus?.kind !== "potion") return;
    document.getElementById(`potion-${focus.id}`)?.scrollIntoView({ block: "center" });
  }, [focus, view]);

  const summary = useMemo(() => summarize(POTIONS, plan), [plan]);
  const shown = useMemo(() => filterPotions(query, category, sort, plan), [query, category, sort, plan]);
  const overlap = useMemo(() => {
    const counts = new Map(summary.ingredients.map((line) => [line.id, line.required]));
    return ingredientOverlap(shown, counts);
  }, [shown, summary.ingredients]);

  function addPotion(recipe: PotionRecipe, choices: Record<string, string>) {
    setPlan((current) => {
      if (current.selected[recipe.id]) return current;
      return { ...current, selected: { ...current.selected, [recipe.id]: { quantity: 1, choices } } };
    });
  }

  function setQuantity(id: string, quantity: number) {
    setPlan((current) => {
      const selected = { ...current.selected };
      if (quantity <= 0 || !Number.isFinite(quantity)) {
        delete selected[id];
      } else if (selected[id]) {
        selected[id] = { ...selected[id], quantity: clampQuantity(quantity) };
      }
      return { ...current, selected };
    });
  }

  function setChoice(id: string, groupId: string, ingredientId: string) {
    setPlan((current) => {
      const existing = current.selected[id];
      if (!existing) return current;
      return {
        ...current,
        selected: { ...current.selected, [id]: { ...existing, choices: { ...existing.choices, [groupId]: ingredientId } } },
      };
    });
  }

  function setOwned(id: string, owned: number) {
    setPlan((current) => ({ ...current, owned: { ...current.owned, [id]: clampOwned(Math.min(MAX_OWNED, owned)) } }));
  }

  function focusIngredient(id: string) {
    setFocus((current) => (current?.kind === "ingredient" && current.id === id ? null : { kind: "ingredient", id }));
  }

  function focusPotion(id: string) {
    setFocus({ kind: "potion", id });
    setView("Recipes");
  }

  const focusLabel = focus?.kind === "ingredient"
    ? ingredientName(focus.id)
    : focus?.kind === "potion"
      ? potionById(focus.id)?.name ?? "That potion"
      : "";

  return (
    <main className="page potions">
      <PageHeader
        title="Potion Crafter"
        subtitle="Browse each recipe, batch the potions you want, and see the ingredients they share."
        leading={<BackButton />}
      />
      <div className="filters">
        <SearchInput value={query} onChange={setQuery} placeholder="Search potions or ingredients" />
        <div className="chips">
          {CATEGORIES.map((item) => (
            <button key={item} type="button" className={item === category ? "chip active" : "chip"} onClick={() => setCategory(item)}>
              {item}
            </button>
          ))}
        </div>
        <label className="potion-sort">
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            {SORTS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <SegmentedControl label="Potion view" options={["Recipes", "Ingredient Map"]} value={view} onChange={setView} />
      </div>
      {focus && (
        <div className="potion-focus">
          <p>{focus.kind === "ingredient" ? `${focusLabel} is highlighted on every recipe that uses it.` : `${focusLabel} is highlighted with the ingredients it uses.`}</p>
          <Button variant="secondary" onClick={() => setView(view === "Recipes" ? "Ingredient Map" : "Recipes")}>
            {view === "Recipes" ? "View on map" : "View recipes"}
          </Button>
          <Button variant="ghost" onClick={() => setFocus(null)}>Clear</Button>
        </div>
      )}
      <div className="potion-layout">
        <section className="potion-board">
          {view === "Recipes" ? (
            shown.length === 0 ? (
              <p className="empty-state">No potions match that search.</p>
            ) : (
              <div className="potion-grid">
                {shown.map((recipe) => {
                  const selection = plan.selected[recipe.id];
                  const linked = focus?.kind === "ingredient" ? recipeUses(recipe, focus.id) : focus?.kind === "potion" ? recipe.id === focus.id : false;
                  return (
                    <PotionRecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      selection={selection}
                      linked={linked}
                      dimmed={Boolean(focus) && !linked}
                      onAdd={(choices) => addPotion(recipe, choices)}
                      onQuantity={(quantity) => setQuantity(recipe.id, quantity)}
                      onChoice={(groupId, ingredientId) => setChoice(recipe.id, groupId, ingredientId)}
                      onFocusIngredient={focusIngredient}
                    />
                  );
                })}
              </div>
            )
          ) : (
            <IngredientMapPanel nodes={overlap} focus={focus} onFocusIngredient={focusIngredient} onFocusPotion={focusPotion} />
          )}
        </section>
        <PotionPlanPanel
          summary={summary}
          onQuantity={setQuantity}
          onOwned={setOwned}
          onFocusIngredient={focusIngredient}
          onClear={() => setConfirmClear(true)}
        />
      </div>
      <Modal title="Clear this plan?" open={confirmClear} onClose={() => setConfirmClear(false)}>
        <p className="dialog-copy">Remove every potion from this plan. Ingredient amounts you already entered stay.</p>
        <div className="row">
          <Button variant="secondary" onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              setPlan((current) => ({ ...current, selected: {} }));
              setConfirmClear(false);
            }}
          >
            Clear plan
          </Button>
        </div>
      </Modal>
    </main>
  );
}

function filterPotions(query: string, category: (typeof CATEGORIES)[number], sort: string, plan: PotionPlan): PotionRecipe[] {
  const text = query.trim().toLowerCase();
  const list = POTIONS.filter((recipe) => {
    if (category === "Bossing" && !recipe.bossing) return false;
    if (category !== "All" && category !== "Bossing" && recipe.category !== category) return false;
    if (!text) return true;
    const chosen = resolvedStacks(recipe, plan.selected[recipe.id]?.choices).map((item) => ingredientName(item.id));
    const alternates = (recipe.choices ?? []).flatMap((group) => group.options.map((item) => ingredientName(item.id)));
    return `${recipe.name} ${recipe.effect} ${recipe.category} ${chosen.join(" ")} ${alternates.join(" ")}`.toLowerCase().includes(text);
  });
  list.sort((a, b) => {
    if (sort === "Longest") return b.minutes - a.minutes || a.name.localeCompare(b.name);
    if (sort === "Simplest") return slotCount(a) - slotCount(b) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
  return list;
}

function slotCount(recipe: PotionRecipe): number {
  return recipe.ingredients.length + (recipe.choices?.length ?? 0);
}

function sanitize(saved: PotionPlan): PotionPlan {
  const knownIngredients = new Set(INGREDIENTS.map((item) => item.id));
  const selected: PotionPlan["selected"] = {};
  const incoming = saved?.selected && typeof saved.selected === "object" ? saved.selected : {};
  for (const [id, entry] of Object.entries(incoming)) {
    const recipe = potionById(id);
    if (!recipe || !entry || typeof entry !== "object") continue;
    const choices = defaultChoices(recipe);
    for (const group of recipe.choices ?? []) {
      const pick = entry.choices?.[group.id];
      if (pick && group.options.some((option) => option.id === pick)) choices[group.id] = pick;
    }
    selected[id] = { quantity: clampQuantity(Number(entry.quantity)), choices };
  }
  const owned: PotionPlan["owned"] = {};
  const savedOwned = saved?.owned && typeof saved.owned === "object" ? saved.owned : {};
  for (const [id, value] of Object.entries(savedOwned)) {
    if (knownIngredients.has(id)) owned[id] = clampOwned(Number(value));
  }
  return { version: 1, selected, owned };
}
