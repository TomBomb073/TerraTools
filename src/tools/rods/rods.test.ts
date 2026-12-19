import { describe, expect, it } from "vitest";
import rods from "../../data/rods.json";

describe("fishing rods", () => {
  it("lists the eleven vanilla rods with wiki fishing power", () => {
    expect(rods).toHaveLength(11);
    expect(rods.map((rod) => rod.name)).toEqual([
      "Wood Fishing Pole",
      "Reinforced Fishing Pole",
      "Fisher of Souls",
      "Fleshcatcher",
      "Chum Caster",
      "Scarab Fishing Rod",
      "Fiberglass Fishing Pole",
      "Mechanic's Rod",
      "Sitting Duck's Fishing Pole",
      "Hotline Fishing Hook",
      "Golden Fishing Rod",
    ]);
    expect(rods.map((rod) => rod.power)).toEqual([5, 15, 20, 22, 25, 30, 30, 35, 40, 45, 50]);
    expect(rods.filter((rod) => rod.lava === "Inherent").map((rod) => rod.id)).toEqual(["hotline-fishing-hook"]);
    expect(rods.find((rod) => rod.id === "hotline-fishing-hook")?.phase).toBe("Hardmode");
  });

  it("ships a local sprite for every rod", async () => {
    const fs = (await import("node:fs")) as unknown as { existsSync: (path: string) => boolean };
    for (const rod of rods) {
      expect(fs.existsSync(`public/assets/rods/${rod.id}.png`)).toBe(true);
    }
  });
});
