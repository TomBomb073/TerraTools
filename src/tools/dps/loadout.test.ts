import { describe, expect, it } from "vitest";
import { calculateDps } from "./calculate";
import { DPS_CATALOG } from "./data";
import {
  ACCESSORY_SLOTS,
  cleanLoadout,
  contributionLines,
  emptyLoadout,
  gearById,
  loadoutTotals,
  migrateLegacy,
  pickerItems,
  placeAccessory,
  resolveLoadout,
} from "./loadout";
import { DEFAULT_INPUT, EMPTY_BONUSES, type DpsInput, type Loadout } from "./types";

function input(patch: Partial<DpsInput> = {}): DpsInput {
  return {
    ...DEFAULT_INPUT,
    ...patch,
    damage: { ...EMPTY_BONUSES, ...patch.damage },
    crit: { ...EMPTY_BONUSES, ...patch.crit },
    loadout: patch.loadout ?? emptyLoadout(),
  };
}

function withGear(loadout: Partial<Loadout>): DpsInput {
  return input({ loadout: { ...emptyLoadout(), ...loadout } });
}

describe("loadout slots", () => {
  it("adds an emblem on top of the manual class bonus", () => {
    const setup = withGear({ accessories: ["ranger-emblem", "", "", "", ""] });
    setup.damage.ranged = 10;
    const resolved = resolveLoadout(setup);
    expect(setup.damage.ranged).toBe(10);
    expect(resolved.damage.ranged).toBe(25);
    expect(resolved.damage.generic).toBe(0);
  });

  it("equips emblems through accessory slots and keeps seven slots", () => {
    expect(emptyLoadout().accessories).toHaveLength(ACCESSORY_SLOTS);
    expect(ACCESSORY_SLOTS).toBe(7);
    const melee = placeAccessory(emptyLoadout(), "warrior-emblem", 0);
    const both = placeAccessory(placeAccessory(melee, "destroyer-emblem", 1), "avenger-emblem", 2);
    expect(both.accessories.slice(0, 3)).toEqual(["warrior-emblem", "destroyer-emblem", "avenger-emblem"]);
    expect(both.accessories).toHaveLength(7);
    const sword = DPS_CATALOG.weapons.find((weapon) => weapon.id === "nights-edge");
    expect(sword).toBeTruthy();
    const resolved = resolveLoadout(input({ weaponId: "nights-edge", loadout: both }));
    expect(resolved.damage.melee).toBe(15);
    expect(resolved.damage.generic).toBe(12 + 10);
    expect(resolved.crit.generic).toBe(8);
  });

  it("does not equip the same accessory twice", () => {
    const once = placeAccessory(emptyLoadout(), "magic-quiver", 0);
    const again = placeAccessory(once, "magic-quiver", 2);
    expect(again.accessories.filter((id) => id === "magic-quiver")).toHaveLength(1);
    expect(again.accessories[2]).toBe("magic-quiver");
  });

  it("applies vortex stealth only for the full set while the state is on", () => {
    expect(resolveLoadout(withGear({ head: "vortex-helmet", vortexStealth: true })).vortexStealth).toBe(false);
    const pieces = { head: "vortex-helmet", body: "vortex-breastplate", legs: "vortex-leggings" };
    expect(resolveLoadout(withGear({ ...pieces, vortexStealth: false })).vortexStealth).toBe(false);
    const on = resolveLoadout(withGear({ ...pieces, vortexStealth: true }));
    expect(on.vortexStealth).toBe(true);
    expect(on.damage.ranged).toBe(0);
  });

  it("counts the obsidian whip bonus once the outfit is complete", () => {
    expect(resolveLoadout(withGear({ head: "obsidian-outlaw-hat" })).obsidianArmor).toBe(false);
    const full = withGear({
      head: "obsidian-outlaw-hat",
      body: "obsidian-longcoat",
      legs: "obsidian-pants",
    });
    expect(resolveLoadout(full).obsidianArmor).toBe(true);
    const whip = DPS_CATALOG.weapons.find((weapon) => weapon.role === "whip");
    expect(whip).toBeTruthy();
    expect(loadoutTotals(full.loadout, whip!, "").speed).toBe(15);
  });

  it("maps quivers, helmets, and potions onto the existing flags", () => {
    const resolved = resolveLoadout(withGear({
      head: "shroomite-helmet",
      accessories: ["magic-quiver", "molten-quiver", "", "", ""],
      buffs: ["archery", "wrath", "rage", "well-fed", "magic-power", "summoning", "bewitched", "striking-moment"],
    }));
    expect(resolved.shroomiteHead).toBe(true);
    expect(resolved.quiver).toBe(true);
    expect(resolved.moltenQuiver).toBe(true);
    expect(resolved.archery).toBe(true);
    expect(resolved.wrath).toBe(true);
    expect(resolved.rage).toBe(true);
    expect(resolved.wellFed).toBe(true);
    expect(resolved.magicPower).toBe(true);
    expect(resolved.summoningPotion).toBe(true);
    expect(resolved.bewitched).toBe(true);
    expect(resolved.strikingMoment).toBe(true);
  });

  it("matches the ranged formula whether the bonuses come from flags or slots", () => {
    const shared = {
      weaponId: "chlorophyte-shotbow",
      modifierId: "godly",
      ammoId: "wooden-arrow",
      damage: { ...EMPTY_BONUSES, ranged: 10 },
    };
    const viaFlags = calculateDps(DPS_CATALOG, input({ ...shared, quiver: true, shroomiteHead: true, archery: true }));
    const viaSlots = calculateDps(DPS_CATALOG, resolveLoadout(input({
      ...shared,
      loadout: {
        ...emptyLoadout(),
        head: "shroomite-helmet",
        accessories: ["magic-quiver", "", "", "", ""],
        buffs: ["archery"],
      },
    })));
    expect(viaSlots.primary.tooltipDamage).toBe(viaFlags.primary.tooltipDamage);
    expect(viaSlots.primary.dps).toBe(viaFlags.primary.dps);
  });

  it("searches partial names and keeps each armour picker to its slot", () => {
    const quivers = pickerItems("accessory", "quiver", "all", [], "").map((item) => item.name);
    expect(quivers).toEqual(expect.arrayContaining(["Magic Quiver", "Molten Quiver", "Stalker's Quiver"]));
    const helmets = pickerItems("head", "", "all", [], "");
    expect(helmets.every((item) => item.slot === "head")).toBe(true);
    expect(helmets.map((item) => item.id)).toContain("shroomite-helmet");
    expect(helmets.map((item) => item.id)).not.toContain("vortex-breastplate");
    expect(helmets.some((item) => item.slot === "body")).toBe(false);
    const chests = pickerItems("body", "", "all", [], "");
    expect(chests.every((item) => item.slot === "body")).toBe(true);
    expect(chests.some((item) => item.id === "vortex-breastplate")).toBe(true);
    expect(chests.some((item) => item.id === "vortex-helmet" || item.id === "vortex-leggings")).toBe(false);
    const legs = pickerItems("legs", "", "all", [], "");
    expect(legs.every((item) => item.slot === "legs")).toBe(true);
    expect(legs.some((item) => item.id === "vortex-leggings")).toBe(true);
    expect(legs.some((item) => item.id === "vortex-breastplate")).toBe(false);
    expect(pickerItems("head", "", "ranged", [], "").every((item) => item.tags.includes("ranged"))).toBe(true);
    expect(pickerItems("head", "Shroomite Helmet!", "all", [], "").map((item) => item.id)).toContain("shroomite-helmet");
    expect(pickerItems("accessory", "Hermes", "all", [], "").map((item) => item.name)).toContain("Hermes Boots");
  });

  it("lists every armour slot and accessory without inventing bonuses", () => {
    expect(pickerItems("head", "", "all", [], "")).toHaveLength(105);
    expect(pickerItems("body", "", "all", [], "")).toHaveLength(81);
    expect(pickerItems("legs", "", "all", [], "")).toHaveLength(70);
    expect(pickerItems("accessory", "", "all", [], "")).toHaveLength(352);
    const molten = gearById("molten-helmet");
    expect(molten?.name).toBe("Molten Helmet");
    expect(molten?.effects).toEqual([]);
    const plain = resolveLoadout(withGear({}));
    const equipped = resolveLoadout(withGear({ head: "molten-helmet" }));
    expect(equipped.damage).toEqual(plain.damage);
    expect(equipped.crit).toEqual(plain.crit);
    expect(equipped.meleeSpeed).toBe(plain.meleeSpeed);
    expect(equipped.armorPenetration).toBe(plain.armorPenetration);
    const melee = { weaponId: "nights-edge" };
    const bare = resolveLoadout(input({ ...melee }));
    const withHelmet = resolveLoadout(input({ ...melee, loadout: { ...emptyLoadout(), head: "molten-helmet" } }));
    expect(calculateDps(DPS_CATALOG, withHelmet).combinedDps).toBe(calculateDps(DPS_CATALOG, bare).combinedDps);
    expect(resolveLoadout(withGear({ head: "shroomite-mask" })).shroomiteHead).toBe(false);
    expect(resolveLoadout(withGear({ head: "shroomite-headgear" })).shroomiteHead).toBe(false);
    expect(resolveLoadout(withGear({ accessories: ["stalkers-quiver", "", "", "", "", "", ""] })).quiver).toBe(false);
    const watch = gearById("copper-watch");
    expect(watch?.effects).toEqual([]);
    const withWatch = resolveLoadout(withGear({ accessories: ["copper-watch", "", "", "", "", "", ""] }));
    expect(withWatch.damage).toEqual(plain.damage);
    expect(withWatch.crit).toEqual(plain.crit);
    expect(calculateDps(DPS_CATALOG, input({ ...melee, loadout: withWatch.loadout })).combinedDps).toBe(calculateDps(DPS_CATALOG, bare).combinedDps);
  });

  it("points every armour and accessory sprite at a static png on disk", async () => {
    const fs = (await import("node:fs")) as unknown as {
      readdirSync: (path: string) => string[];
      existsSync: (path: string) => boolean;
    };
    const folder = "public/assets/dps";
    const files = new Set(fs.readdirSync(folder));
    const gear = [
      ...pickerItems("head", "", "all", [], ""),
      ...pickerItems("body", "", "all", [], ""),
      ...pickerItems("legs", "", "all", [], ""),
      ...pickerItems("accessory", "", "all", [], ""),
    ];
    expect(gear).toHaveLength(608);
    for (const item of gear) {
      expect(item.icon).toMatch(/\.png$/);
      expect(files.has(item.icon ?? "")).toBe(true);
      expect(fs.existsSync(`${folder}/${item.icon ?? ""}`)).toBe(true);
    }
    expect(files.has("yoraiz0rs-spell.gif")).toBe(false);
    expect(files.has("helium-moss-fishing-bobber.gif")).toBe(false);
    expect([...files].some((name) => name.endsWith(".gif"))).toBe(false);
    expect(gearById("magic-quiver")?.icon).toBe("magic-quiver.png");
    expect(gearById("shroomite-helmet")?.icon).toBe("shroomite-helmet.png");
  });

  it("shows the modeled contribution and marks effects the weapon cannot use", () => {
    const quiver = gearById("magic-quiver");
    const bow = DPS_CATALOG.weapons.find((weapon) => weapon.id === "chlorophyte-shotbow");
    const sword = DPS_CATALOG.weapons.find((weapon) => weapon.id === "nights-edge");
    expect(quiver && bow && sword).toBeTruthy();
    expect(contributionLines(quiver!, emptyLoadout(), bow!, "wooden-arrow")).toEqual(["+10% arrow damage"]);
    expect(contributionLines(quiver!, emptyLoadout(), sword!, "")).toEqual(["+10% arrow damage", "Not this weapon"]);
  });

  it("moves an exact saved preset into a slot and leaves mixed manual bonuses alone", () => {
    const destroyer = migrateLegacy({
      ...DEFAULT_INPUT,
      damage: { ...EMPTY_BONUSES, generic: 10 },
      crit: { ...EMPTY_BONUSES, generic: 8 },
      quiver: true,
      archery: true,
    });
    expect(destroyer.loadout.accessories).toContain("destroyer-emblem");
    expect(destroyer.loadout.accessories).toContain("magic-quiver");
    expect(destroyer.loadout.buffs).toEqual(["archery"]);
    expect(destroyer.damage.generic).toBe(0);
    expect(destroyer.crit.generic).toBe(0);
    const resolved = resolveLoadout(input(destroyer));
    expect(resolved.damage.generic).toBe(10);
    expect(resolved.crit.generic).toBe(8);

    const typed = migrateLegacy({ damage: { ...EMPTY_BONUSES, ranged: 15, generic: 4 }, crit: { ...EMPTY_BONUSES } });
    expect(typed.loadout.accessories.every((id) => id === "")).toBe(true);
    expect(typed.damage.ranged).toBe(15);
    expect(typed.damage.generic).toBe(4);
  });

  it("drops unknown or duplicate saved gear", () => {
    const cleaned = cleanLoadout({
      head: "not-real",
      body: "vortex-breastplate",
      accessories: ["magic-quiver", "magic-quiver", "nope"],
      buffs: ["wrath", "wrath", "helmet"],
      vortexStealth: true,
    });
    expect(cleaned.head).toBe("");
    expect(cleaned.body).toBe("vortex-breastplate");
    expect(cleaned.accessories.filter((id) => id === "magic-quiver")).toHaveLength(1);
    expect(cleaned.buffs).toEqual(["wrath"]);
    expect(cleaned.vortexStealth).toBe(true);
  });

  it("sums visible gear into the loadout total and leaves the manual field out", () => {
    const loadout: Loadout = {
      ...emptyLoadout(),
      accessories: ["destroyer-emblem", "avenger-emblem", "ranger-emblem", "", ""],
      buffs: ["wrath"],
    };
    const ranged = DPS_CATALOG.weapons.find((weapon) => weapon.id === "megashark");
    expect(ranged).toBeTruthy();
    const totals = loadoutTotals(loadout, ranged!, "musket-ball");
    expect(totals.damage).toBe(10 + 12 + 15 + 10);
    expect(totals.crit).toBe(8);
  });
});
