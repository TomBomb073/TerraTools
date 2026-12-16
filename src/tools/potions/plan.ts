import { BREW_STATIONS, defaultChoices, ingredientName } from "./catalog";
import type { IngredientNeed, IngredientStack, OverlapNode, PlanSummary, PotionPlan, PotionRecipe } from "./types";
import { MAX_OWNED, MAX_QUANTITY } from "./types";

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(value)));
}

export function clampOwned(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_OWNED, Math.max(0, Math.trunc(value)));
}

export function resolvedStacks(recipe: PotionRecipe, choices: Record<string, string> | undefined): IngredientStack[] {
  const stacks = [...recipe.ingredients];
  const fallback = defaultChoices(recipe);
  for (const group of recipe.choices ?? []) {
    const picked = choices?.[group.id] ?? fallback[group.id];
    const option = group.options.find((item) => item.id === picked) ?? group.options[0];
    if (option) stacks.push(option);
  }
  return stacks;
}

export function potionProgress(
  recipe: PotionRecipe,
  quantity: number,
  choices: Record<string, string> | undefined,
  owned: Record<string, number>,
): { craftable: number; missing: PlanSummary["potions"][number]["missing"] } {
  let craftable = quantity;
  const missing: PlanSummary["potions"][number]["missing"] = [];
  for (const stack of resolvedStacks(recipe, choices)) {
    const have = clampOwned(owned[stack.id] ?? 0);
    const required = stack.count * quantity;
    const can = stack.count <= 0 ? quantity : Math.floor(have / stack.count);
    craftable = Math.min(craftable, can);
    if (have < required) missing.push({ id: stack.id, name: ingredientName(stack.id), need: required - have });
  }
  return { craftable, missing };
}

export function summarize(recipes: readonly PotionRecipe[], plan: PotionPlan): PlanSummary {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const needs = new Map<string, IngredientNeed>();
  const potions: PlanSummary["potions"] = [];
  let potionTotal = 0;

  for (const [id, selection] of Object.entries(plan.selected)) {
    const recipe = byId.get(id);
    if (!recipe || selection.quantity <= 0) continue;
    const quantity = clampQuantity(selection.quantity);
    potionTotal += quantity;
    const progress = potionProgress(recipe, quantity, selection.choices, plan.owned);
    potions.push({ recipe, quantity, choices: selection.choices, ...progress });
    for (const stack of resolvedStacks(recipe, selection.choices)) {
      const count = stack.count * quantity;
      const current = needs.get(stack.id) ?? {
        id: stack.id,
        name: ingredientName(stack.id),
        required: 0,
        owned: clampOwned(plan.owned[stack.id] ?? 0),
        stillNeed: 0,
        sources: [],
      };
      current.required += count;
      current.sources.push({ potionId: recipe.id, name: recipe.name, count });
      needs.set(stack.id, current);
    }
  }

  const ingredients = [...needs.values()].map((line) => ({
    ...line,
    stillNeed: Math.max(0, line.required - line.owned),
  }));
  ingredients.sort((a, b) => b.stillNeed - a.stillNeed || b.required - a.required || a.name.localeCompare(b.name));
  potions.sort((a, b) => a.recipe.name.localeCompare(b.recipe.name));

  return {
    potions,
    ingredients,
    potionTotal,
    recipeCount: potions.length,
    shortCount: ingredients.filter((line) => line.stillNeed > 0).length,
    stations: potions.length > 0 ? [...BREW_STATIONS] : [],
  };
}

export function ingredientOverlap(recipes: readonly PotionRecipe[], planCounts: ReadonlyMap<string, number>): OverlapNode[] {
  const nodes = new Map<string, Set<string>>();
  for (const recipe of recipes) {
    const ids = new Set<string>();
    for (const stack of recipe.ingredients) ids.add(stack.id);
    for (const group of recipe.choices ?? []) {
      for (const option of group.options) ids.add(option.id);
    }
    for (const id of ids) {
      const list = nodes.get(id) ?? new Set<string>();
      list.add(recipe.id);
      nodes.set(id, list);
    }
  }

  return [...nodes.entries()]
    .map(([id, potionIds]) => ({
      id,
      name: ingredientName(id),
      potionIds: [...potionIds].sort((a, b) => {
        const left = recipes.find((recipe) => recipe.id === a)?.name ?? a;
        const right = recipes.find((recipe) => recipe.id === b)?.name ?? b;
        return left.localeCompare(right);
      }),
      planCount: planCounts.get(id) ?? 0,
    }))
    .sort((a, b) => b.potionIds.length - a.potionIds.length || a.name.localeCompare(b.name));
}
