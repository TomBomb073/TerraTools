import { describe, expect, it } from "vitest";
import { BOSSES, PATH, bossById, filterBosses } from "./data";

describe("boss progression data", () => {
  it("includes every desktop boss from the wiki list", () => {
    expect(BOSSES).toHaveLength(33);
    expect(new Set(BOSSES.map((boss) => boss.id)).size).toBe(33);
    expect(BOSSES.filter((boss) => boss.stage === "pre-hardmode" && boss.kind !== "event")).toHaveLength(8);
  });

  it("searches by partial name", () => {
    expect(filterBosses("all", "moon").map((boss) => boss.id)).toEqual(["moon-lord"]);
    expect(filterBosses("all", "CULT").map((boss) => boss.id)).toEqual(["lunatic-cultist"]);
    expect(filterBosses("all", "ske").map((boss) => boss.id)).toEqual(["skeletron", "skeletron-prime"]);
  });

  it("keeps the world-evil bosses as alternatives", () => {
    const eater = bossById("eater-of-worlds");
    const brain = bossById("brain-of-cthulhu");
    expect(eater?.kind).toBe("world-evil");
    expect(brain?.kind).toBe("world-evil");
    expect(eater?.world).toBe("corruption");
    expect(brain?.world).toBe("crimson");
    const branch = PATH[0].lanes[0].cells.find((cell) => cell.ids.length > 1);
    expect(branch?.ids).toEqual(["eater-of-worlds", "brain-of-cthulhu"]);
    expect(branch?.label).toMatch(/or/i);
  });

  it("groups the mechanical bosses instead of forcing an order", () => {
    const hardmode = PATH.find((stage) => stage.id === "hardmode");
    const mechs = hardmode?.lanes.flatMap((lane) => lane.cells).find((cell) => cell.ids.includes("the-twins"));
    expect(mechs?.label).toMatch(/any order/i);
    expect(mechs?.ids).toEqual(["the-destroyer", "the-twins", "skeletron-prime"]);
    expect(bossById("queen-bee")?.kind).toBe("optional");
    expect(bossById("queen-slime")?.kind).toBe("optional");
    expect(bossById("mechdusa")?.kind).toBe("seed");
  });

  it("filters by stage, event, and optional", () => {
    expect(filterBosses("endgame", "").map((boss) => boss.id)).toContain("moon-lord");
    expect(filterBosses("optional", "").every((boss) => boss.kind === "optional")).toBe(true);
    expect(filterBosses("event", "").some((boss) => boss.id === "mechdusa")).toBe(true);
    expect(filterBosses("event", "").every((boss) => boss.kind === "event" || boss.kind === "seed")).toBe(true);
    expect(filterBosses("pre-hardmode", "queen")).toEqual([bossById("queen-bee")]);
  });

  it("records the verified summon and progression gates", () => {
    expect(bossById("eye-of-cthulhu")?.naturalSpawn).toContain("200");
    expect(bossById("eye-of-cthulhu")?.naturalSpawn).toContain("10 defense");
    expect(bossById("wall-of-flesh")?.unlocks.join(" ")).toContain("Hardmode");
    expect(bossById("plantera")?.loot.find((drop) => drop.id === "temple-key")?.chance).toContain("100%");
    expect(bossById("moon-lord")?.summons.find((summon) => summon.id === "celestial-sigil")?.detail).toContain("12 of each");
    expect(bossById("the-destroyer")?.naturalSpawn).toContain("1/10");
  });

  it("points every boss, summon, and drop at a static png", async () => {
    const fs = (await import("node:fs")) as unknown as {
      readdirSync: (path: string) => string[];
      existsSync: (path: string) => boolean;
    };
    const bosses = new Set(fs.readdirSync("public/assets/bosses"));
    const summons = new Set(fs.readdirSync("public/assets/bosses/summons"));
    const drops = new Set(fs.readdirSync("public/assets/bosses/drops"));
    expect([...bosses].some((name) => name.endsWith(".gif"))).toBe(false);
    expect([...summons].some((name) => name.endsWith(".gif"))).toBe(false);
    expect([...drops].some((name) => name.endsWith(".gif"))).toBe(false);
    for (const boss of BOSSES) {
      expect(bosses.has(`${boss.id}.png`)).toBe(true);
      for (const summon of boss.summons) {
        if (summon.sprite) expect(summons.has(`${summon.sprite}.png`)).toBe(true);
        for (const id of summon.bossSprites ?? []) expect(bosses.has(`${id}.png`)).toBe(true);
      }
      for (const drop of boss.loot) {
        expect(drops.has(`${drop.id}.png`)).toBe(true);
        expect(fs.existsSync(`public/assets/bosses/drops/${drop.id}.png`)).toBe(true);
      }
    }
  });
});
