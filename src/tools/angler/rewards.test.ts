import { describe, expect, it } from "vitest";
import { FIXED_REWARDS, RANDOM_REWARDS } from "./data";
import {
  accessoryRowChance,
  adjustedDenominator,
  baitRewardChance,
  chanceMultiplier,
  coinSpan,
  formatCoins,
  formatRoll,
  mainRewardOdds,
  nextFixedReward,
  nextRandomUnlock,
  rollChance,
} from "./rewards";

describe("angler reward math", () => {
  it("matches the wiki chance multiplier examples", () => {
    expect(chanceMultiplier(10, 1)).toBeCloseTo(0.81, 5);
    expect(chanceMultiplier(1, 0.75)).toBeCloseTo(0.77963, 4);
    expect(chanceMultiplier(50, 1)).toBeCloseTo(0.45, 5);
    expect(chanceMultiplier(100, 1)).toBeCloseTo(0.225, 5);
    expect(chanceMultiplier(151, 1)).toBeCloseTo(0.135, 5);
  });

  it("adjusts random rolls with floor(p × multiplier)", () => {
    expect(adjustedDenominator(250, 0.81)).toBe(202);
    expect(rollChance(250, 0.81)).toBeCloseTo(1 / 202, 8);
    expect(formatRoll(100, 0.81)).toBe("1/81");
  });

  it("reproduces the wiki normal coin table using the 0.015 constant", () => {
    const one = coinSpan(1, false, false);
    expect(one.min).toBe(27);
    expect(one.max).toBe(112);
    expect(formatCoins(one.minCopper)).toBe("27 silver");
    expect(formatCoins(one.maxCopper)).toBe("1 gold");

    const ten = coinSpan(10, false, false);
    expect(ten.min).toBe(33);
    expect(ten.max).toBe(135);
    expect(formatCoins(ten.minCopper)).toBe("33 silver");
    expect(formatCoins(ten.maxCopper)).toBe("1 gold");

    const fifty = coinSpan(50, false, false);
    expect(formatCoins(fifty.minCopper)).toBe("55 silver");
    expect(formatCoins(fifty.maxCopper)).toBe("2 gold");
  });

  it("orders main rewards so earlier successes reduce later effective chances", () => {
    const odds = mainRewardOdds({
      quest: 80,
      hardmode: true,
      priceModifier: 1,
      bumblebeeTuna: false,
      owned: [],
    });
    const golden = odds.rows.find((row) => row.id === "golden-fishing-rod-random");
    const hotline = odds.rows.find((row) => row.id === "hotline-fishing-hook");
    expect(golden?.rollChance).toBeGreaterThan(0);
    expect(hotline?.effective ?? 0).toBeLessThan(hotline?.rollChance ?? 1);
    const randomRows = odds.rows.filter((row) => row.id !== "potions");
    expect(randomRows.reduce((sum, row) => sum + row.effective, 0) + odds.accessoryChance + odds.potionChance).toBeCloseTo(1, 5);
  });

  it("skips hardmode-only rows in pre-Hardmode without consuming reach", () => {
    const odds = mainRewardOdds({
      quest: 40,
      hardmode: false,
      priceModifier: 1,
      bumblebeeTuna: false,
      owned: [],
    });
    const hotline = odds.rows.find((row) => row.id === "hotline-fishing-hook");
    const bucket = odds.rows.find((row) => row.id === "bottomless-water-bucket-random");
    expect(hotline?.eligible).toBe(false);
    expect(hotline?.effective).toBe(0);
    expect(bucket?.eligible).toBe(true);
    expect(bucket?.effective).toBeGreaterThan(0);
  });

  it("reports the next milestone helpers from fixed and random tables", () => {
    expect(nextFixedReward(37)).toBeNull();
    expect(nextRandomUnlock(37)?.id).toBe("golden-fishing-rod-random");
    expect(nextRandomUnlock(37)?.minQuest).toBe(76);
    expect(RANDOM_REWARDS.find((reward) => reward.id === "hotline-fishing-hook")?.minQuest).toBe(26);
  });

  it("computes the combined accessory row chance", () => {
    const chance = accessoryRowChance(0.81);
    expect(chance).toBeGreaterThan(0);
    expect(chance).toBeLessThan(1);
  });

  it("guarantees bait rewards once the denominator is low enough", () => {
    expect(baitRewardChance(chanceMultiplier(34, 0.75))).toBe(1);
    expect(baitRewardChance(chanceMultiplier(10, 1.5))).toBeLessThan(1);
  });
});