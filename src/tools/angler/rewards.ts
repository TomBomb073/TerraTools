import {
  ACCESSORY_POOL,
  ACCESSORY_UPGRADES,
  BAIT,
  FIXED_REWARDS,
  RANDOM_REWARDS,
  type RandomReward,
} from "./data";

export interface RewardQuery {
  /** Quest number being turned in. The 10th turn-in is 10. */
  quest: number;
  hardmode: boolean;
  /** Angler purchasing price modifier. 0.75, 1, and 1.5 match the wiki examples. */
  priceModifier: number;
  /** Today's quest fish is Bumblebee Tuna. */
  bumblebeeTuna: boolean;
  /** Accessory and upgrade ids the player already has. */
  owned: readonly string[];
}

export interface ChanceRow {
  id: string;
  name: string;
  eligible: boolean;
  reason: string;
  /** 1/p before the quest multiplier. Null when the row is not a single 1/p roll. */
  baseDenominator: number | null;
  /** 1/floor(p × multiplier) when this row is actually tested. */
  rollChance: number | null;
  /** Unconditional chance this row is the one that ends the main reward. */
  effective: number;
  hardmodeOnly: boolean;
}

export interface MainRewardOdds {
  multiplier: number;
  baseMultiplier: number;
  fixed: { id: string; name: string } | null;
  rows: ChanceRow[];
  accessoryChance: number;
  accessories: Array<{ id: string; name: string; effective: number }>;
  potionChance: number;
  honeyChance: number;
}

export function baseChanceMultiplier(quests: number): number {
  const quest = Math.max(0, quests);
  if (quest <= 50) return 1 - quest * 0.01;
  if (quest <= 100) return 0.5 - (quest - 50) * 0.005;
  if (quest <= 150) return 0.25 - (quest - 100) * 0.002;
  return 0.15;
}

/** Final multiplier. A smaller number makes 1/floor(p × multiplier) rolls more likely. */
export function chanceMultiplier(quests: number, priceModifier: number): number {
  return baseChanceMultiplier(quests) * 0.9 * ((1 + priceModifier) / 2);
}

export function adjustedDenominator(base: number, multiplier: number): number {
  return Math.max(1, Math.floor(base * multiplier));
}

export function rollChance(base: number, multiplier: number): number {
  return 1 / adjustedDenominator(base, multiplier);
}

/**
 * Combined chance that the accessory row succeeds.
 * Three virtual 1/40 rolls, three virtual 1/30 rolls, one virtual 1/25 roll, then × 0.8.
 */
export function accessoryRowChance(multiplier: number): number {
  const fail40 = 1 - rollChance(40, multiplier);
  const fail30 = 1 - rollChance(30, multiplier);
  const fail25 = 1 - rollChance(25, multiplier);
  return (1 - fail40 ** 3 * fail30 ** 3 * fail25) * 0.8;
}

export function decorationChance(quests: number, multiplier: number): number {
  return clamp01(1 - ((100 - quests) / 100) * multiplier);
}

/** Chance a bait stack is awarded. Guaranteed once the denominator drops to 51 or below. */
export function baitRewardChance(multiplier: number): number {
  const denominator = Math.floor(100 * multiplier);
  if (denominator <= 51) return 1;
  return 51 / denominator;
}

export function firstGuaranteedBaitQuest(priceModifier: number): number {
  for (let quest = 0; quest <= 200; quest += 1) {
    if (baitRewardChance(chanceMultiplier(quest, priceModifier)) >= 1) return quest;
  }
  return 200;
}

/** Expected bait count once a bait reward has already succeeded. Starts at 1, plus six rolls. */
export function expectedBaitStack(quests: number): number {
  const divisors = [25, 50, 100, 150, 200, 250];
  return 1 + divisors.reduce((sum, divisor) => sum + Math.min(1, (quests + 1) / divisor), 0);
}

export interface CoinSpan {
  min: number;
  max: number;
  /** Copper value after the gold/silver conversion the wiki describes. */
  minCopper: number;
  maxCopper: number;
}

export function coinAmount(quests: number, roll: number, worldScale: number): number {
  const stepped = Math.floor((quests + 50) / 2);
  const scaled = Math.floor(Math.floor(stepped * roll * 0.015) * 1.5);
  return scaled * worldScale;
}

export function coinsToCopper(amount: number): number {
  if (amount > 100) return Math.min(10, Math.floor(amount / 100)) * 10000;
  return Math.min(99, Math.max(1, amount)) * 100;
}

export function coinSpan(quests: number, hardmode: boolean, expert: boolean): CoinSpan {
  const scale = (hardmode ? 2 : 1) * (expert ? 2 : 1);
  const min = coinAmount(quests, 50, scale);
  const max = coinAmount(quests, 200, scale);
  return { min, max, minCopper: coinsToCopper(min), maxCopper: coinsToCopper(max) };
}

export function formatCoins(copper: number): string {
  const gold = Math.floor(copper / 10000);
  const silver = Math.floor((copper % 10000) / 100);
  if (gold > 0 && silver > 0) return `${gold} gold ${silver} silver`;
  if (gold > 0) return `${gold} gold`;
  return `${silver} silver`;
}

export function ownedAccessoryIds(owned: readonly string[]): Set<string> {
  const gone = new Set<string>();
  for (const id of owned) {
    const upgrade = ACCESSORY_UPGRADES.find((entry) => entry.id === id);
    if (upgrade) upgrade.removes.forEach((item) => gone.add(item));
    if (ACCESSORY_POOL.some((item) => item.id === id)) gone.add(id);
  }
  return gone;
}

export function mainRewardOdds(query: RewardQuery): MainRewardOdds {
  const quest = Math.max(0, Math.trunc(query.quest));
  const multiplier = chanceMultiplier(quest, query.priceModifier);
  const fixed = FIXED_REWARDS.find((reward) => reward.quest === quest) ?? null;
  const rows: ChanceRow[] = [];
  let reach = fixed ? 0 : 1;

  const honeyChance = !fixed && query.bumblebeeTuna ? (query.hardmode ? 1 : 0.5) : 0;
  if (!fixed && query.bumblebeeTuna) reach = query.hardmode ? 0 : 0.5;

  for (const reward of RANDOM_REWARDS) {
    rows.push(randomRow(reward, query, multiplier, reach));
    const row = rows[rows.length - 1];
    if (row.eligible && row.rollChance != null) reach *= 1 - row.rollChance;
  }

  const accessoryChance = reach * accessoryRowChance(multiplier);
  const pool = accessorySplit(query.owned, accessoryChance);
  if (!fixed) reach *= 1 - accessoryRowChance(multiplier);

  rows.push({
    id: "potions",
    name: "Fishing, Sonar, or Crate Potion",
    eligible: !fixed && reach > 0,
    reason: fixed ? "A numbered reward already ended this turn-in." : "Awarded only when every earlier row fails. 2–5 of one type.",
    baseDenominator: null,
    rollChance: fixed ? 0 : 1,
    effective: fixed ? 0 : reach,
    hardmodeOnly: false,
  });

  return {
    multiplier,
    baseMultiplier: baseChanceMultiplier(quest),
    fixed,
    rows,
    accessoryChance: fixed ? 0 : accessoryChance,
    accessories: pool,
    potionChance: fixed ? 0 : reach,
    honeyChance,
  };
}

export function baitTypeOdds(quests: number, multiplier: number): Array<{ id: string; name: string; effective: number }> {
  let reach = 1;
  const rows = BAIT.map((bait) => {
    if (!("denominator" in bait) || bait.denominator == null) {
      const effective = reach;
      reach = 0;
      return { id: bait.id, name: bait.name, effective };
    }
    const chance = rollChance(bait.denominator, multiplier);
    const effective = reach * chance;
    reach *= 1 - chance;
    return { id: bait.id, name: bait.name, effective };
  });
  void quests;
  return rows;
}

function randomRow(reward: RandomReward, query: RewardQuery, multiplier: number, reach: number): ChanceRow {
  const questGate = reward.minQuest == null || query.quest >= reward.minQuest;
  const modeGate = !reward.hardmodeOnly || query.hardmode;
  const eligible = questGate && modeGate && reach > 0 && reward.denominator != null;
  const conditional = reward.denominator == null ? null : rollChance(reward.denominator, multiplier);
  let reason = reward.note;
  if (!questGate) reason = `Eligible after quest ${reward.minQuest}.`;
  else if (!modeGate) reason = "Unavailable until Hardmode.";
  else if (reach <= 0) reason = "An earlier guaranteed reward already ended this turn-in.";
  return {
    id: reward.id,
    name: reward.name,
    eligible,
    reason,
    baseDenominator: reward.denominator ?? null,
    rollChance: conditional,
    effective: eligible && conditional != null ? reach * conditional : 0,
    hardmodeOnly: reward.hardmodeOnly === true,
  };
}

function accessorySplit(owned: readonly string[], rowChance: number): Array<{ id: string; name: string; effective: number }> {
  const gone = ownedAccessoryIds(owned);
  const remaining = ACCESSORY_POOL.filter((item) => !gone.has(item.id));
  const pool = remaining.length > 0 ? remaining : ACCESSORY_POOL;
  const share = pool.length === 0 ? 0 : rowChance / pool.length;
  return ACCESSORY_POOL.map((item) => ({
    id: item.id,
    name: item.name,
    effective: pool.some((entry) => entry.id === item.id) ? share : 0,
  }));
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function formatPercent(fraction: number, digits = 2): string {
  if (!Number.isFinite(fraction) || fraction <= 0) return "0%";
  return `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: digits })}%`;
}

export function formatRoll(baseDenominator: number | null, multiplier: number): string {
  if (baseDenominator == null) return "—";
  const adjusted = adjustedDenominator(baseDenominator, multiplier);
  return `1/${adjusted}`;
}

export function nextFixedReward(quests: number): (typeof FIXED_REWARDS)[number] | null {
  return FIXED_REWARDS.find((reward) => reward.quest > quests) ?? null;
}

export function nextRandomUnlock(quests: number): RandomReward | null {
  return RANDOM_REWARDS.find((reward) => (reward.minQuest ?? 0) > quests) ?? null;
}

export function eligibleRandomRewards(quests: number, hardmode: boolean): RandomReward[] {
  return RANDOM_REWARDS.filter((reward) => {
    if (reward.minQuest != null && quests < reward.minQuest) return false;
    if (reward.hardmodeOnly && !hardmode) return false;
    return true;
  });
}

export function timelineMaxQuest(): number {
  return 250;
}
