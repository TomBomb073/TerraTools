import { describe, expect, it } from "vitest";
import { calculateDps, defenseResult, roundHalfToEven } from "./calculate";
import { DPS_CATALOG } from "./data";
import { DEFAULT_INPUT, EMPTY_BONUSES, type DpsCatalog, type DpsInput, type Weapon } from "./types";

function input(patch: Partial<DpsInput> = {}): DpsInput {
  return {
    ...DEFAULT_INPUT,
    ...patch,
    damage: { ...EMPTY_BONUSES, ...patch.damage },
    crit: { ...EMPTY_BONUSES, ...patch.crit },
    banner: patch.banner ?? false,
    variance: patch.variance ?? false,
  };
}

function weapon(patch: Partial<Weapon> & Pick<Weapon, "id" | "name" | "damageClass">): Weapon {
  return {
    role: "weapon",
    damage: 10,
    useTime: 30,
    useAnimation: 30,
    knockback: 4,
    crit: 0,
    mana: 0,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: patch.damageClass === "melee" ? "melee" : "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: [{ name: "Hit", factor: 1, ideal: 1, typical: 1, delivery: patch.damageClass === "melee" ? "melee" : "projectile", iframeTicks: 0 }],
    note: "",
    ...patch,
  };
}

const fixture: DpsCatalog = {
  weapons: [
    weapon({ id: "sword", name: "Sword", damageClass: "melee", damage: 100, autoReuse: true, timing: "melee" }),
    weapon({ id: "fast-blade", name: "Fast Blade", damageClass: "melee", damage: 16, useTime: 16, useAnimation: 16, autoReuse: true, meleeSpeedMultiplier: 0.75, timing: "melee" }),
    weapon({ id: "plain-blade", name: "Plain Blade", damageClass: "melee", damage: 16, useTime: 16, useAnimation: 16, autoReuse: true, timing: "melee" }),
    weapon({ id: "gun", name: "Gun", damageClass: "ranged", damage: 20, useTime: 10, useAnimation: 10, ammo: "bullet", crit: 0 }),
    weapon({ id: "staff", name: "Staff", damageClass: "magic", damage: 30, useTime: 20, useAnimation: 20, mana: 10, crit: 0 }),
    weapon({
      id: "imp",
      name: "Imp",
      damageClass: "summon",
      role: "minion",
      damage: 10,
      timing: "minion",
      attackInterval: 30,
      scaling: "linear",
      crit: 0,
    }),
    weapon({ id: "burn", name: "Burn", damageClass: "melee", damage: 20, useTime: 60, useAnimation: 60, timing: "melee", dotDps: 4, dotDuration: 10, crit: 0 }),
  ],
  modifiers: DPS_CATALOG.modifiers,
  ammo: [
    ...DPS_CATALOG.ammo,
    { id: "fallen-star", name: "Fallen Star", kind: "bullet", damage: -1, armorPenetration: 0, dotDps: 0, dotDuration: 0 },
    { id: "piercing", name: "Piercing Bullet", kind: "bullet", damage: 5, armorPenetration: 10, dotDps: 0, dotDuration: 0 },
  ],
  enemies: DPS_CATALOG.enemies,
};

describe("dps calculator", () => {
  it("rounds prefix halves to even", () => {
    expect(roundHalfToEven(22.5)).toBe(22);
    expect(roundHalfToEven(23.5)).toBe(24);
    expect(roundHalfToEven(34 * 1.15)).toBe(39);
    expect(roundHalfToEven(200 * 1.15)).toBe(230);
  });

  it("adds damage bonuses instead of multiplying them", () => {
    const result = calculateDps(fixture, input({ weaponId: "sword", damage: { ...EMPTY_BONUSES, generic: 15, melee: 10 } }));
    expect(result.primary.tooltipDamage).toBe(125);
  });

  it("keeps a melee bonus off a ranged weapon", () => {
    const result = calculateDps(fixture, input({ weaponId: "gun", ammoId: "musket-ball", damage: { ...EMPTY_BONUSES, melee: 100 } }));
    expect(result.primary.tooltipDamage).toBe(20);
    expect(result.primary.parts[0]?.base).toBe(27);
  });

  it("applies a prefix to damage and speed", () => {
    const legendary = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", modifierId: "legendary" }));
    const plain = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge" }));
    expect(plain.primary.prefixedDamage).toBe(40);
    expect(plain.primary.useTicks).toBe(24);
    expect(legendary.primary.prefixedDamage).toBe(46);
    expect(legendary.primary.useTicks).toBe(21);
    expect(legendary.primary.critChance).toBeCloseTo(0.09);
  });

  it("doubles a crit after defense", () => {
    expect(defenseResult(50, 10, 0)).toEqual({ damage: 45, effectiveDefense: 10, removed: 5 });
    const result = calculateDps(fixture, input({
      weaponId: "sword",
      targetId: "custom",
      customHealth: 500,
      customDefense: 10,
      crit: { ...EMPTY_BONUSES, melee: 100 },
    }));
    expect(result.primary.parts[0]?.nonCrit).toBe(95);
    expect(result.primary.parts[0]?.critHit).toBe(190);
    expect(result.primary.parts[0]?.expected).toBe(190);
  });

  it("weights expected damage by crit chance", () => {
    const result = calculateDps(fixture, input({
      weaponId: "sword",
      targetId: "custom",
      customDefense: 0,
      crit: { ...EMPTY_BONUSES, melee: 50 },
    }));
    expect(result.primary.parts[0]?.expected).toBe(150);
    expect(result.primary.dps).toBeCloseTo(150 * result.primary.attacksPerSecond);
  });

  it("uses half defense on every difficulty and never goes below 1", () => {
    const classic = calculateDps(fixture, input({ weaponId: "sword", difficulty: "classic", targetId: "custom", customDefense: 10, customHealth: 100 }));
    const expert = calculateDps(fixture, input({ weaponId: "sword", difficulty: "expert", targetId: "custom", customDefense: 10, customHealth: 100 }));
    expect(classic.primary.parts[0]?.nonCrit).toBe(95);
    expect(expert.primary.parts[0]?.nonCrit).toBe(95);
    expect(expert.primary.tooltipDamage).toBe(classic.primary.tooltipDamage);
    const crushed = calculateDps(fixture, input({ weaponId: "sword", targetId: "custom", customDefense: 500, customHealth: 100 }));
    expect(crushed.primary.parts[0]?.nonCrit).toBe(1);
  });

  it("cancels defense with armor penetration and stops at zero", () => {
    const partial = calculateDps(fixture, input({
      weaponId: "gun",
      ammoId: "piercing",
      targetId: "custom",
      customDefense: 20,
      customHealth: 100,
    }));
    const full = calculateDps(fixture, input({
      weaponId: "gun",
      ammoId: "piercing",
      armorPenetration: 20,
      targetId: "custom",
      customDefense: 20,
      customHealth: 100,
    }));
    expect(partial.primary.parts[0]?.nonCrit).toBe(20);
    expect(full.primary.parts[0]?.nonCrit).toBe(25);
    expect(full.effectiveDefense).toBe(0);
  });

  it("splits ranged weapon damage and ammo the way the shotbow example does", () => {
    const result = calculateDps(DPS_CATALOG, input({
      weaponId: "chlorophyte-shotbow",
      modifierId: "godly",
      ammoId: "wooden-arrow",
      damage: { ...EMPTY_BONUSES, ranged: 126 },
      quiver: true,
      shroomiteHead: true,
      archery: true,
      hitMode: "typical",
    }));
    expect(result.primary.prefixedDamage).toBe(39);
    expect(result.primary.tooltipDamage).toBe(116);
    expect(result.primary.parts[0]?.base).toBe(127);
    expect(result.primary.parts[0]?.connecting).toBe(2.33);
  });

  it("does not assume every projectile hits", () => {
    const typical = calculateDps(DPS_CATALOG, input({ weaponId: "chlorophyte-shotbow", ammoId: "wooden-arrow", hitMode: "typical" }));
    const ideal = calculateDps(DPS_CATALOG, input({ weaponId: "chlorophyte-shotbow", ammoId: "wooden-arrow", hitMode: "ideal" }));
    expect(typical.primary.parts[0]?.connecting).toBe(2.33);
    expect(ideal.primary.parts[0]?.connecting).toBe(3);
    expect(typical.primary.dps / ideal.primary.dps).toBeCloseTo(2.33 / 3);
  });

  it("matches the Megashark's published timing and adds crit on top", () => {
    const result = calculateDps(DPS_CATALOG, input({ weaponId: "megashark", ammoId: "musket-ball" }));
    expect(result.primary.parts[0]?.base).toBe(32);
    expect(result.primary.useTicks).toBe(7);
    expect(result.primary.attacksPerSecond).toBeCloseTo(60 / 7);
    expect(result.primary.dpsBeforeDefense).toBeCloseTo(32 * 1.04 * (60 / 7));
    const unreal = calculateDps(DPS_CATALOG, input({ weaponId: "megashark", ammoId: "musket-ball", modifierId: "unreal" }));
    expect(unreal.primary.useTicks).toBe(6);
  });

  it("adds fallen-star ammo without the ranged multiplier", () => {
    const result = calculateDps(fixture, input({ weaponId: "gun", ammoId: "fallen-star" }));
    expect(result.primary.parts[0]?.base).toBe(19);
  });

  it("speeds melee with floor division and the autoswing tick", () => {
    const slow = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", meleeSpeed: 100 }));
    expect(slow.primary.useTicks).toBe(11);
    const terra = calculateDps(fixture, input({ weaponId: "fast-blade", meleeSpeed: 100 }));
    const plain = calculateDps(fixture, input({ weaponId: "plain-blade", meleeSpeed: 100 }));
    expect(terra.primary.useTicks).toBe(8);
    expect(plain.primary.useTicks).toBe(7);
  });

  it("scales the stardust dragon by segments instead of minion count", () => {
    const one = calculateDps(DPS_CATALOG, input({ weaponId: "stardust-dragon", minions: 1 }));
    const two = calculateDps(DPS_CATALOG, input({ weaponId: "stardust-dragon", minions: 2 }));
    const eleven = calculateDps(DPS_CATALOG, input({ weaponId: "stardust-dragon", minions: 11 }));
    expect(one.primary.parts[0]?.base).toBe(67);
    expect(two.primary.parts[0]?.base).toBe(86);
    expect(eleven.primary.parts[0]?.base).toBe(251);
    expect(two.primary.dps).not.toBeCloseTo(one.primary.dps * 2);
    expect(one.primary.attacksPerSecond).toBeCloseTo(60 / 7);
  });

  it("doubles a linear summon and leaves the whip tag off the whip itself", () => {
    const one = calculateDps(fixture, input({ weaponId: "imp", minions: 1 }));
    const two = calculateDps(fixture, input({ weaponId: "imp", minions: 2 }));
    expect(two.primary.dps).toBeCloseTo(one.primary.dps * 2);
    const paired = calculateDps(DPS_CATALOG, input({ weaponId: "kaleidoscope", pairedId: "stardust-dragon", minions: 1 }));
    expect(paired.primary.parts[0]?.base).toBe(170);
    expect(paired.primary.critChance).toBe(0);
    expect(paired.paired?.parts[0]?.base).toBe(87);
    expect(paired.paired?.critChance).toBeCloseTo(0.1);
    expect(paired.combinedDps).toBeCloseTo(paired.primary.sustainedDps + (paired.paired?.sustainedDps ?? 0));
  });

  it("caps demon scythe hits with immunity frames", () => {
    const result = calculateDps(DPS_CATALOG, input({ weaponId: "demon-scythe", hitMode: "typical", manaMode: "infinite" }));
    expect(result.primary.attacksPerSecond).toBeCloseTo(3);
    expect(result.primary.parts[0]?.perSecond).toBeCloseTo(6);
  });

  it("keeps debuff damage out of the hit", () => {
    const result = calculateDps(fixture, input({ weaponId: "burn" }));
    expect(result.primary.dotDps).toBe(4);
    expect(result.primary.dps).toBeCloseTo(20);
    expect(result.dotDps).toBe(4);
  });

  it("separates magic burst from mana-limited sustained damage", () => {
    const infinite = calculateDps(DPS_CATALOG, input({ weaponId: "demon-scythe", manaMode: "infinite", hitMode: "ideal" }));
    const real = calculateDps(DPS_CATALOG, input({ weaponId: "demon-scythe", manaMode: "real", usePotions: false, maxMana: 200, hitMode: "ideal" }));
    expect(infinite.primary.sustainedDps).toBeCloseTo(infinite.primary.burstDps);
    expect(real.primary.manaLimited).toBe(true);
    expect(real.primary.sustainedDps).toBeGreaterThan(0);
    expect(real.primary.sustainedDps).toBeLessThan(real.primary.burstDps);
  });

  it("applies banners by difficulty and never to a boss", () => {
    const slime = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", targetId: "blue-slime", banner: true }));
    const expert = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", targetId: "blue-slime", banner: true, difficulty: "expert" }));
    const boss = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", targetId: "eye-of-cthulhu", banner: true, difficulty: "expert" }));
    expect(slime.bannerFactor).toBe(1.5);
    expect(expert.bannerFactor).toBe(2);
    expect(boss.bannerApplied).toBe(false);
    expect(boss.bannerFactor).toBe(1);
  });

  it("uses a different defense for each Eye of Cthulhu phase", () => {
    const result = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", targetId: "eye-of-cthulhu" }));
    expect(result.phases).toHaveLength(2);
    expect(result.phases[1]?.dps).toBeGreaterThan(result.phases[0]?.dps ?? 0);
    expect(result.ttkSeconds).toBeCloseTo((result.phases[0]?.seconds ?? 0) + (result.phases[1]?.seconds ?? 0));
    const expert = calculateDps(DPS_CATALOG, input({ weaponId: "nights-edge", targetId: "eye-of-cthulhu", difficulty: "expert" }));
    expect(expert.phases.map((phase) => phase.defense)).toEqual([12, 0, -15, -30]);
    expect(expert.primary.tooltipDamage).toBe(result.primary.tooltipDamage);
  });

  it("reports variance bounds and keeps the average on an even spread", () => {
    const result = calculateDps(fixture, input({ weaponId: "sword", variance: true, targetId: "custom", customDefense: 0, customHealth: 1000 }));
    expect(result.primary.parts[0]?.min).toBe(85);
    expect(result.primary.parts[0]?.max).toBe(115);
    expect(result.primary.parts[0]?.nonCritMin).toBe(85);
    expect(result.primary.parts[0]?.nonCritMax).toBe(115);
    expect(result.primary.parts[0]?.expected).toBeCloseTo(100);
  });

  it("keeps critical variance on the doubled post-defense hit", () => {
    const result = calculateDps(fixture, input({
      weaponId: "sword",
      variance: true,
      targetId: "custom",
      customDefense: 0,
      customHealth: 1000,
      crit: { ...EMPTY_BONUSES, melee: 50 },
    }));
    expect(result.primary.parts[0]?.nonCritMin).toBe(85);
    expect(result.primary.parts[0]?.nonCritMax).toBe(115);
    expect(result.primary.parts[0]?.critMin).toBe(170);
    expect(result.primary.parts[0]?.critMax).toBe(230);
  });

  it("rejects a knockback reforge on the wooden bow and ignores a self-pair", () => {
    const bow = calculateDps(DPS_CATALOG, input({ weaponId: "wooden-bow", modifierId: "unreal", ammoId: "wooden-arrow" }));
    expect(bow.primary.modifierName).toBe("No modifier");
    expect(bow.primary.prefixedDamage).toBe(4);
    const loop = calculateDps(DPS_CATALOG, input({ weaponId: "kaleidoscope", pairedId: "kaleidoscope" }));
    expect(loop.paired).toBeNull();
    const huge = calculateDps(DPS_CATALOG, input({ weaponId: "stardust-dragon", minions: 20, meleeSpeed: Number.NaN }));
    expect(Number.isFinite(huge.primary.dps)).toBe(true);
    expect(huge.primary.dps).toBeGreaterThan(0);
  });

  it("reproduces the godly Meowmere melee example and the cat's 125% hit", () => {
    const result = calculateDps(DPS_CATALOG, input({
      weaponId: "meowmere",
      modifierId: "godly",
      damage: { ...EMPTY_BONUSES, melee: 98 },
      hitMode: "typical",
    }));
    expect(result.primary.prefixedDamage).toBe(230);
    expect(result.primary.tooltipDamage).toBe(455);
    expect(result.primary.parts[0]?.base).toBe(568);
    expect(result.primary.parts[0]?.name).toBe("Cat head");
  });
});
