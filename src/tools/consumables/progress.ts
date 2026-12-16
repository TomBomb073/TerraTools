import boosts from "../../data/consumables.json";

export interface Boost {
  id: string;
  name: string;
  itemId: number;
  kind: "health" | "mana" | "buff";
  maximum: number;
  effect: string;
  source: string;
}

export const BOOSTS = boosts as Boost[];
export const BOOST_BY_ID: Record<string, Boost> = Object.fromEntries(BOOSTS.map((item) => [item.id, item]));

export const BASE_HEALTH = 100;
export const BASE_MANA = 20;
export const FRUIT_HEALTH = 400;

export type Used = Record<string, number>;

export function usedCount(used: Used, itemId: string): number {
  const count = Number(used[itemId] ?? 0);
  if (!Number.isFinite(count)) return 0;
  return Math.max(0, Math.trunc(count));
}

export function health(used: Used): number {
  const crystals = Math.min(usedCount(used, "life_crystal"), BOOST_BY_ID.life_crystal.maximum);
  let total = BASE_HEALTH + 20 * crystals;
  if (total >= FRUIT_HEALTH) {
    total += 5 * Math.min(usedCount(used, "life_fruit"), BOOST_BY_ID.life_fruit.maximum);
  }
  return Math.min(total, 500);
}

export function mana(used: Used): number {
  const crystals = Math.min(usedCount(used, "mana_crystal"), BOOST_BY_ID.mana_crystal.maximum);
  return Math.min(BASE_MANA + 20 * crystals, 200);
}

export function isFinished(item: Boost, used: Used): boolean {
  return usedCount(used, item.id) >= item.maximum;
}

export type UpgradeState = "available" | "progress" | "applied" | "maxed" | "locked";

export function upgradeState(item: Boost, used: Used): UpgradeState {
  if (isFinished(item, used)) return item.maximum > 1 ? "maxed" : "applied";
  if (item.id === "life_fruit" && health(used) < FRUIT_HEALTH) return "locked";
  if (usedCount(used, item.id) > 0) return "progress";
  return "available";
}

export function canAdd(item: Boost, used: Used): boolean {
  if (isFinished(item, used)) return false;
  if (item.id === "life_fruit" && health(used) < FRUIT_HEALTH) return false;
  return true;
}

export function addOne(used: Used, itemId: string): Used {
  const item = BOOST_BY_ID[itemId];
  if (!canAdd(item, used)) return { ...used };
  return { ...used, [itemId]: usedCount(used, itemId) + 1 };
}

export function removeOne(used: Used, itemId: string): Used {
  const next = { ...used };
  const left = usedCount(used, itemId) - 1;
  if (left <= 0) delete next[itemId];
  else next[itemId] = left;
  return next;
}
