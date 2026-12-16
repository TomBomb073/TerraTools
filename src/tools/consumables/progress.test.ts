import { describe, expect, it } from "vitest";
import { BOOST_BY_ID, BOOSTS, addOne, canAdd, health, isFinished, mana, upgradeState } from "./progress";

describe("permanent boosts", () => {
  it("climbs health and mana to their caps", () => {
    let used: Record<string, number> = {};
    expect(health(used)).toBe(100);
    expect(mana(used)).toBe(20);
    for (let i = 0; i < 15; i += 1) used = addOne(used, "life_crystal");
    expect(health(used)).toBe(400);
    expect(canAdd(BOOST_BY_ID.life_crystal, used)).toBe(false);
    used = addOne(used, "life_fruit");
    expect(health(used)).toBe(405);
    for (let i = 0; i < 19; i += 1) used = addOne(used, "life_fruit");
    expect(health(used)).toBe(500);
    for (let i = 0; i < 9; i += 1) used = addOne(used, "mana_crystal");
    expect(mana(used)).toBe(200);
  });

  it("holds life fruit until 400 health", () => {
    let used: Record<string, number> = {};
    for (let i = 0; i < 14; i += 1) used = addOne(used, "life_crystal");
    expect(health(used)).toBe(380);
    expect(canAdd(BOOST_BY_ID.life_fruit, used)).toBe(false);
    expect(addOne(used, "life_fruit")).toEqual(used);
    used = addOne(used, "life_crystal");
    expect(canAdd(BOOST_BY_ID.life_fruit, used)).toBe(true);
  });

  it("finishes one-time buffs at one and stacks at their maximum", () => {
    expect(isFinished(BOOST_BY_ID.demon_heart, addOne({}, "demon_heart"))).toBe(true);
    expect(isFinished(BOOST_BY_ID.life_crystal, { life_crystal: 14 })).toBe(false);
    expect(isFinished(BOOST_BY_ID.life_crystal, { life_crystal: 15 })).toBe(true);
    expect(isFinished(BOOST_BY_ID.mana_crystal, { mana_crystal: 9 })).toBe(true);
    expect(BOOSTS).toHaveLength(16);
  });

  it("names upgrade states for the tracker", () => {
    expect(upgradeState(BOOST_BY_ID.life_crystal, {})).toBe("available");
    expect(upgradeState(BOOST_BY_ID.life_crystal, { life_crystal: 4 })).toBe("progress");
    expect(upgradeState(BOOST_BY_ID.life_crystal, { life_crystal: 15 })).toBe("maxed");
    expect(upgradeState(BOOST_BY_ID.demon_heart, { demon_heart: 1 })).toBe("applied");
    expect(upgradeState(BOOST_BY_ID.life_fruit, { life_crystal: 14 })).toBe("locked");
    expect(upgradeState(BOOST_BY_ID.life_fruit, { life_crystal: 15 })).toBe("available");
  });
});
