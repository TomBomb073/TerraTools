export type PotionCategory = "Combat" | "Exploration" | "Mining" | "Fishing" | "Utility";

export interface Ingredient {
  id: string;
  name: string;
}

export interface IngredientStack {
  id: string;
  count: number;
}

export interface IngredientChoice {
  id: string;
  options: IngredientStack[];
}

export interface PotionRecipe {
  id: string;
  name: string;
  category: PotionCategory;
  bossing: boolean;
  effect: string;
  minutes: number;
  ingredients: IngredientStack[];
  choices?: IngredientChoice[];
}

export interface PotionSelection {
  quantity: number;
  choices: Record<string, string>;
}

export interface PotionPlan {
  version: 1;
  selected: Record<string, PotionSelection>;
  owned: Record<string, number>;
}

export interface IngredientSource {
  potionId: string;
  name: string;
  count: number;
}

export interface IngredientNeed {
  id: string;
  name: string;
  required: number;
  owned: number;
  stillNeed: number;
  sources: IngredientSource[];
}

export interface IngredientGap {
  id: string;
  name: string;
  need: number;
}

export interface PlanSummary {
  potions: Array<{
    recipe: PotionRecipe;
    quantity: number;
    choices: Record<string, string>;
    craftable: number;
    missing: IngredientGap[];
  }>;
  ingredients: IngredientNeed[];
  potionTotal: number;
  recipeCount: number;
  shortCount: number;
  stations: string[];
}

export interface OverlapNode {
  id: string;
  name: string;
  potionIds: string[];
  planCount: number;
}

export type PotionFocus = { kind: "ingredient" | "potion"; id: string } | null;

export const EMPTY_PLAN: PotionPlan = { version: 1, selected: {}, owned: {} };
export const MAX_QUANTITY = 999;
export const MAX_OWNED = 999_999;

export const CATEGORIES: Array<"All" | "Bossing" | PotionCategory> = [
  "All",
  "Combat",
  "Bossing",
  "Exploration",
  "Mining",
  "Fishing",
  "Utility",
];
