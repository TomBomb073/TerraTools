import { describe, expect, it } from "vitest";
import { CATALOG } from "./ToolCatalog";

const names = new Set(CATALOG.map((tool) => tool.name));

describe("tool catalogue", () => {
  it("includes the vanilla pick, axe, and hammer sets once each", () => {
    expect(CATALOG).toHaveLength(105);
    expect(new Set(CATALOG.map((tool) => tool.id)).size).toBe(105);
    expect(CATALOG.filter((tool) => tool.pick > 0)).toHaveLength(44);
    expect(CATALOG.filter((tool) => tool.axe > 0)).toHaveLength(42);
    expect(CATALOG.filter((tool) => tool.hammer > 0)).toHaveLength(32);
  });

  it("keeps multifunctional tools on every page that uses their power", () => {
    const byName = (name: string) => CATALOG.find((tool) => tool.name === name);
    const drax = byName("Drax");
    const pickaxeAxe = byName("Pickaxe Axe");
    const picksaw = byName("Picksaw");
    const hamaxe = byName("Molten Hamaxe");
    expect(drax?.pick).toBeGreaterThan(0);
    expect(drax?.axe).toBeGreaterThan(0);
    expect(drax?.kinds).toContain("drill");
    expect(pickaxeAxe?.pick).toBe(200);
    expect(pickaxeAxe?.axe).toBe(110);
    expect(picksaw?.pick).toBe(210);
    expect(picksaw?.axe).toBe(125);
    expect(hamaxe?.axe).toBe(150);
    expect(hamaxe?.hammer).toBe(70);
    expect(hamaxe?.multi).toBe(true);
  });

  it("uses tool speed rather than use time, and keeps wiki power thresholds", () => {
    const copper = CATALOG.find((tool) => tool.name === "Copper Pickaxe");
    const drill = CATALOG.find((tool) => tool.name === "Adamantite Drill");
    const reaver = CATALOG.find((tool) => tool.name === "Reaver Shark");
    const laser = CATALOG.find((tool) => tool.name === "Laser Drill");
    const pwnhammer = CATALOG.find((tool) => tool.name === "Pwnhammer");
    expect(copper?.speed).toBe(15);
    expect(copper?.pick).toBe(35);
    expect(drill?.speed).toBe(4);
    expect(drill?.pick).toBe(180);
    expect(reaver?.pick).toBe(59);
    expect(reaver?.notes).toContain("Cannot mine Hellstone");
    expect(laser?.pick).toBe(230);
    expect(laser?.range).toBe(11);
    expect(pwnhammer?.hammer).toBe(80);
    expect(names.has("Nebula Axe")).toBe(false);
    expect(names.has("Solar Flare Hammer")).toBe(false);
    expect(names.has("Vortex Chainsaw")).toBe(false);
  });

  it("has an offline sprite for every tool", async () => {
    const fs = (await import("node:fs")) as unknown as { existsSync: (path: string) => boolean };
    for (const tool of CATALOG) {
      expect(fs.existsSync(`public/assets/tools/${tool.id}.png`), tool.id).toBe(true);
    }
  });
});
