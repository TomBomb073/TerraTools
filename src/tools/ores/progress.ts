import { ORE_STEPS, type OreStep } from "./steps";

export function nextOre(reached: readonly string[], steps: readonly OreStep[] = ORE_STEPS): OreStep | null {
  const have = new Set(reached);
  return steps.find((step) => !have.has(step.id)) ?? null;
}
