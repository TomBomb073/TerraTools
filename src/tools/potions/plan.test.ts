import { describe, expect, it } from "vitest";
import { INGREDIENTS, POTIONS, potionById } from "./catalog";
import { ingredientOverlap, potionProgress, resolvedStacks, summarize } from "./plan";
import type { PotionPlan } from "./types";
import { EMPTY_PLAN } from "./types";

function plan(selected: PotionPlan["selected"], owned: PotionPlan["owned"] = {}): PotionPlan {
  return { version: 1, selected, owned };
}

function stacks(id: string) {
  const recipe = potionById(id);
  if (!recipe) throw new Error(id);
  return resolvedStacks(recipe, {}).map((item) => `${item.id}:${item.count}`);
}

describe("potion planner", () => {
  it("keeps every recipe on bottled water and known ingredients", () => {
    const known = new Set(INGREDIENTS.map((item) => item.id));
    expect(new Set(POTIONS.map((recipe) => recipe.id)).size).toBe(POTIONS.length);
    for (const recipe of POTIONS) {
      expect(recipe.minutes).toBeGreaterThan(0);
      expect(recipe.ingredients[0]?.id).toBe("bottled-water");
      for (const item of resolvedStacks(recipe, {})) expect(known.has(item.id)).toBe(true);
    }
  });

  it("matches the wiki counts for shared and alternate recipes", () => {
    expect(stacks("ironskin")).toEqual(["bottled-water:1", "daybloom:1", "iron-ore:1"]);
    expect(stacks("crate")).toEqual(["bottled-water:1", "amber:1", "moonglow:1", "shiverthorn:1", "waterleaf:1"]);
    expect(stacks("dangersense")).toContain("cobweb:10");
    expect(stacks("inferno")).toContain("obsidifish:2");
    expect(stacks("biome-sight")).toContain("grass-seeds:5");
    expect(potionById("builder")?.minutes).toBe(45);
    expect(potionById("gills")?.minutes).toBe(4);
    expect(potionById("gravitation")?.minutes).toBe(3);
    expect(potionById("greater-luck")?.minutes).toBe(15);
  });

  it("combines a batch and keeps the unchosen ore out of the total", () => {
    const summary = summarize(POTIONS, plan({
      ironskin: { quantity: 2, choices: { ore: "lead-ore" } },
      regeneration: { quantity: 1, choices: {} },
    }, { "bottled-water": 1 }));
    const line = (id: string) => summary.ingredients.find((item) => item.id === id);
    expect(summary.potionTotal).toBe(3);
    expect(summary.stations).toEqual(["Placed Bottle", "Alchemy Table", "Alchemy Flask"]);
    expect(line("bottled-water")).toMatchObject({ required: 3, owned: 1, stillNeed: 2 });
    expect(line("daybloom")).toMatchObject({ required: 3, stillNeed: 3 });
    expect(line("lead-ore")).toMatchObject({ required: 2 });
    expect(line("iron-ore")).toBeUndefined();
    expect(line("mushroom")?.sources.map((source) => source.name)).toEqual(["Regeneration Potion"]);
    expect(summary.shortCount).toBe(summary.ingredients.length);
  });

  it("marks an ingredient covered when the owned count meets the plan", () => {
    const summary = summarize(POTIONS, plan(
      { swiftness: { quantity: 4, choices: {} } },
      { "bottled-water": 4, blinkroot: 10, cactus: 4 },
    ));
    expect(summary.shortCount).toBe(0);
    expect(summary.ingredients.every((item) => item.stillNeed === 0)).toBe(true);
  });

  it("counts how many of one potion the owned stack can finish", () => {
    const recipe = potionById("ironskin");
    if (!recipe) throw new Error("ironskin");
    expect(potionProgress(recipe, 10, { ore: "iron-ore" }, {
      "bottled-water": 10,
      daybloom: 8,
      "iron-ore": 9,
    })).toEqual({
      craftable: 8,
      missing: [
        { id: "daybloom", name: "Daybloom", need: 2 },
        { id: "iron-ore", name: "Iron Ore", need: 1 },
      ],
    });
  });

  it("starts empty and links shared ingredients across recipes", () => {
    expect(summarize(POTIONS, EMPTY_PLAN).ingredients).toEqual([]);
    const counts = new Map([["daybloom", 12]]);
    const daybloom = ingredientOverlap(POTIONS, counts).find((node) => node.id === "daybloom");
    expect(daybloom?.potionIds).toEqual(expect.arrayContaining(["ironskin", "regeneration", "archery"]));
    expect(daybloom?.planCount).toBe(12);
    expect(ingredientOverlap(POTIONS, counts).find((node) => node.id === "bottled-water")?.potionIds).toHaveLength(POTIONS.length);
  });
});
