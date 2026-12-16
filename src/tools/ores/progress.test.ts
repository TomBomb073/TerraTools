import { describe, expect, it } from "vitest";
import { nextOre } from "./progress";
import { ORE_ITEMS, ORE_STEPS } from "./steps";

describe("ore progression", () => {
  it("lists twelve tiers from copper to luminite", () => {
    expect(ORE_STEPS.map((step) => step.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(ORE_STEPS[0]?.name).toBe("Copper or Tin");
    expect(ORE_STEPS.at(-1)?.name).toBe("Luminite");
    expect(new Set(ORE_STEPS.map((step) => step.id)).size).toBe(ORE_STEPS.length);
  });

  it("points at the first tier that is not marked", () => {
    expect(nextOre([])?.id).toBe("copper-tin");
    expect(nextOre(["copper-tin", "iron-lead"])?.id).toBe("silver-tungsten");
    expect(nextOre(ORE_STEPS.map((step) => step.id))).toBeNull();
  });

  it("gives every tier a source, crafts, and a next step", () => {
    for (const step of ORE_STEPS) {
      expect(step.found.length).toBeGreaterThan(0);
      expect(step.pick.length).toBeGreaterThan(0);
      expect(step.next.length).toBeGreaterThan(0);
      expect(step.makes.length).toBeGreaterThan(0);
      const items = ORE_ITEMS[step.id] ?? [];
      expect(items.some((item) => item.kind === "ore")).toBe(true);
      expect(items.some((item) => item.kind === "bar")).toBe(true);
    }
  });
});
