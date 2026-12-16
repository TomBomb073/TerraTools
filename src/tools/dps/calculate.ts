import type {
  Ammo,
  AttackPart,
  BonusPercents,
  DamageClass,
  Difficulty,
  DpsCatalog,
  DpsInput,
  DpsResult,
  Modifier,
  PartResult,
  Phase,
  Weapon,
  WeaponBreakdown,
} from "./types";

const NONE_MODIFIER: Modifier = {
  id: "none",
  name: "No modifier",
  damage: 1,
  speed: 0,
  crit: 0,
  knockback: 1,
  mana: 1,
  group: "common",
};

/** Round halves to the nearest even integer, matching .NET's default Math.Round. */
export function roundHalfToEven(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Number(value.toFixed(8));
  const sign = snapped < 0 ? -1 : 1;
  const abs = Math.abs(snapped);
  const floor = Math.floor(abs);
  const fraction = abs - floor;
  const rounded = Math.abs(fraction - 0.5) < 1e-8 ? (floor % 2 === 0 ? floor : floor + 1) : Math.round(abs);
  return rounded * sign;
}

export function defenseResult(amount: number, defense: number, penetration: number): { damage: number; effectiveDefense: number; removed: number } {
  if (!(amount > 0)) return { damage: 0, effectiveDefense: defense, removed: 0 };
  const effectiveDefense = defense > 0 ? Math.max(0, defense - Math.max(0, penetration)) : defense;
  const damage = Math.max(1, Math.floor(amount - effectiveDefense / 2));
  return { damage, effectiveDefense, removed: amount - damage };
}

export function attackTiming(
  weapon: Weapon,
  useAnimation: number,
  meleeSpeed: number,
  whipSpeed: number,
  whipSet: number,
): { ticks: number; shots: number; perSecond: number } {
  const animation = Math.max(1, useAnimation);
  if (weapon.timing === "minion") {
    const ticks = Math.max(1, weapon.attackInterval || 60);
    return { ticks, shots: 1, perSecond: 60 / ticks };
  }
  if (weapon.timing === "whip") {
    const speed = Math.max(0.05, (1 + meleeSpeed + whipSpeed) * whipSet);
    const ticks = Math.max(1, Math.floor(animation / speed) + weapon.reuseDelay);
    return { ticks, shots: 1, perSecond: 60 / ticks };
  }
  if (weapon.timing === "melee") {
    const speed = Math.max(0.05, 1 + meleeSpeed * weapon.meleeSpeedMultiplier);
    const scaled = Math.floor(animation / speed) + weapon.reuseDelay;
    const ticks = Math.max(1, weapon.autoReuse ? scaled - 1 : scaled);
    return { ticks, shots: 1, perSecond: 60 / ticks };
  }
  const shots = Math.max(1, Math.ceil(animation / Math.max(1, weapon.useTime)));
  return { ticks: animation, shots, perSecond: (shots * 60) / animation };
}

export function calculateDps(catalog: DpsCatalog, input: DpsInput): DpsResult {
  const weapon = catalog.weapons.find((entry) => entry.id === input.weaponId) ?? catalog.weapons[0];
  const target = resolveTarget(catalog, input);
  const bannerFactor = bannerMultiplier(input, target.boss, target.banner, target.army);
  const minions = summonCount(input);
  const context: FightContext = { input, bannerFactor, minions, bannerOn: bannerFactor !== 1 };
  const tag = whipTag(catalog, input, weapon);
  const listedDefense = target.phases[0]?.defense ?? 0;
  const primary = buildWeapon(catalog, weapon, context, tag.forPrimary, listedDefense);
  const pairedWeapon = pairCandidate(catalog, weapon, input.pairedId);
  const paired = pairedWeapon ? buildWeapon(catalog, pairedWeapon, context, tag.forPair, listedDefense) : null;
  const dotDps = primary.dotDps + (paired?.dotDps ?? 0);
  const phases = target.phases.map((phase) => {
    const direct = dpsAtDefense(catalog, weapon, context, tag.forPrimary, phase.defense)
      + (pairedWeapon ? dpsAtDefense(catalog, pairedWeapon, context, tag.forPair, phase.defense) : 0);
    const dps = direct + dotDps;
    return { name: phase.name, health: phase.health, defense: phase.defense, dps, seconds: dps > 0 ? phase.health / dps : Number.POSITIVE_INFINITY };
  });
  const ttk = phases.some((phase) => !Number.isFinite(phase.seconds)) ? null : phases.reduce((sum, phase) => sum + phase.seconds, 0);
  const sample = primary.parts[0];
  return {
    primary,
    paired,
    combinedDps: primary.sustainedDps + (paired?.sustainedDps ?? 0),
    dotDps,
    ttkSeconds: ttk,
    phases,
    bannerFactor,
    bannerApplied: bannerFactor !== 1,
    listedDefense,
    effectiveDefense: listedDefense > 0 ? Math.max(0, listedDefense - primary.armorPenetration) : listedDefense,
    armorPenetration: primary.armorPenetration,
    defenseRemoved: sample ? sample.nominalBefore - sample.nonCrit : 0,
    targetName: target.name,
    targetNote: target.note,
    minions,
  };
}

interface FightContext {
  input: DpsInput;
  bannerFactor: number;
  minions: number;
  bannerOn: boolean;
}

interface TagState {
  forPrimary: { damage: number; crit: number } | null;
  forPair: { damage: number; crit: number } | null;
}

function whipTag(catalog: DpsCatalog, input: DpsInput, weapon: Weapon): TagState {
  const paired = catalog.weapons.find((entry) => entry.id === input.pairedId);
  const whip = weapon.role === "whip" ? weapon : paired?.role === "whip" ? paired : undefined;
  const receiver = weapon.role === "minion" || weapon.role === "sentry" ? weapon : paired?.role === "minion" || paired?.role === "sentry" ? paired : undefined;
  if (!whip || !receiver || whip.tagDamage <= 0) return { forPrimary: null, forPair: null };
  const tag = { damage: whip.tagDamage, crit: whip.tagCrit };
  return {
    forPrimary: weapon.id === receiver.id ? tag : null,
    forPair: paired?.id === receiver.id ? tag : null,
  };
}

function pairCandidate(catalog: DpsCatalog, weapon: Weapon, pairedId: string): Weapon | undefined {
  const paired = catalog.weapons.find((entry) => entry.id === pairedId);
  if (!paired || paired.id === weapon.id) return undefined;
  const whipWithMinion = weapon.role === "whip" && (paired.role === "minion" || paired.role === "sentry");
  const minionWithWhip = (weapon.role === "minion" || weapon.role === "sentry") && paired.role === "whip";
  return whipWithMinion || minionWithWhip ? paired : undefined;
}

function dpsAtDefense(catalog: DpsCatalog, weapon: Weapon, context: FightContext, tag: { damage: number; crit: number } | null, defense: number): number {
  return buildWeapon(catalog, weapon, context, tag, defense).sustainedDps;
}

function buildWeapon(
  catalog: DpsCatalog,
  weapon: Weapon,
  context: FightContext,
  tag: { damage: number; crit: number } | null,
  defense: number,
): WeaponBreakdown {
  const { input, bannerFactor } = context;
  const modifier = catalog.modifiers.find((entry) => entry.id === input.modifierId) ?? NONE_MODIFIER;
  const legal = modifierFits(weapon, modifier) ? modifier : NONE_MODIFIER;
  const ammo = catalog.ammo.find((entry) => entry.id === input.ammoId && entry.kind === weapon.ammo);
  const steps: string[] = [];
  const notes: string[] = [];
  if (weapon.note) notes.push(weapon.note);

  const prefixedDamage = roundHalfToEven(weapon.damage * legal.damage);
  const speedFactor = 1 - legal.speed;
  const useAnimation = Math.max(1, roundHalfToEven(weapon.useAnimation * speedFactor));
  const manaCost = Math.max(0, roundHalfToEven(weapon.mana * legal.mana * (1 - clamp(input.manaCostReduction, 0, 100) / 100)));
  steps.push(`Prefix ${legal.name}: ${weapon.damage} damage becomes ${prefixedDamage}. Use time ${weapon.useAnimation} becomes ${useAnimation} ticks.`);

  const multipliers = stackedMultipliers(input, weapon.damageClass);
  const sickness = weapon.damageClass === "magic" ? clamp(input.manaSickness, 0, 100) / 100 : 0;
  const classMultiplier = Math.max(0, multipliers.total * (1 - sickness));
  steps.push(`Damage multiplier ${formatFactor(classMultiplier)} = 1 + ${formatPercent(multipliers.generic)} generic + ${formatPercent(multipliers.specific)} ${weapon.damageClass}${sickness > 0 ? `, then ×${formatFactor(1 - sickness)} Mana Sickness` : ""}. Bonuses add together before any special multiplier.`);

  let tooltip = Math.floor(prefixedDamage * classMultiplier);
  let payload = tooltip;
  if (weapon.damageClass === "ranged") {
    const ranged = rangedDamage(prefixedDamage, multipliers.total, input, weapon, ammo);
    tooltip = ranged.tooltip;
    payload = ranged.payload;
    steps.push(...ranged.steps);
  } else {
    steps.push(`Tooltip damage ${tooltip} = floor(${prefixedDamage} × ${formatFactor(classMultiplier)}).`);
    payload = tooltip;
  }

  const count = weapon.role === "minion" ? context.minions : weapon.role === "sentry" ? clamp(Math.trunc(input.sentries), 1, 20) : 1;
  if (weapon.scaling === "dragon") {
    const segments = Math.min(51, 2 * count + 2);
    const scale = 1 + 0.23 * (segments - 1);
    payload = Math.floor(payload * scale);
    steps.push(`Stardust Dragon: ${count} slot${count === 1 ? "" : "s"} grow ${segments} segments. Damage ${payload} = floor(tooltip × ${formatFactor(scale)}). Extra slots do not add another dragon.`);
    notes.push("Dragon damage is not tooltip damage × minion count.");
  }

  const tagFlat = tag && (weapon.role === "minion" || weapon.role === "sentry") ? Math.floor(tag.damage * Math.max(0, multipliers.total)) : 0;
  if (tagFlat > 0) {
    steps.push(`Whip tag adds ${tagFlat} after summon damage is applied. It is not added again on the whip's own hit.`);
  }

  const meleeSpeed = clamp(input.meleeSpeed, 0, 500) / 100;
  const whipSpeed = clamp(input.whipSpeed, 0, 500) / 100;
  const whipSet = input.obsidianArmor ? 1.15 : 1;
  const timing = weapon.timing === "projectile"
    ? projectileTiming(useAnimation, Math.max(1, roundHalfToEven(weapon.useTime * speedFactor)))
    : attackTiming(weapon, useAnimation, meleeSpeed, whipSpeed, whipSet);
  steps.push(`Effective use time ${timing.ticks} ticks, ${trim(timing.perSecond)} attacks per second.`);
  if (weapon.timing === "melee" && weapon.autoReuse) notes.push("Autoswing melee skips the last tick, so the swing is one tick faster than the listed use time.");
  if (weapon.timing === "minion") notes.push("Attack rate comes from the minion's immunity frames, not from the staff's use time.");

  const critChance = critChanceFor(weapon, legal, input, tag);
  steps.push(`Critical chance ${trim(critChance * 100)}%. A crit doubles damage after defense.`);

  const penetration = Math.max(0, weapon.armorPenetration + (ammo?.armorPenetration ?? 0) + clamp(input.armorPenetration, 0, 1000));
  const parts = weapon.parts.map((part, index) => evaluatePart(part, payload, tagFlat, index === 0, weapon, input, bannerFactor, timing.perSecond, critChance, penetration, defense, count));
  if (parts.some((part) => part.connecting * timing.perSecond - part.perSecond > 0.01)) {
    notes.push("Immunity frames cap how often one target can be hit, so extra projectiles do not all add to single-target DPS.");
  }
  if (weapon.scaling === "linear" && count > 1) {
    steps.push(`${count} summons each attack at the full rate.`);
  }

  const dpsBeforeDefense = parts.reduce((sum, part) => sum + part.beforeDefense * part.perSecond, 0);
  const burstDps = parts.reduce((sum, part) => sum + part.expected * part.perSecond, 0);
  const uptime = dotUptime(weapon, ammo, parts);
  const dotDps = ((weapon.dotDps > 0 ? weapon.dotDps : 0) + (ammo?.dotDps ?? 0)) * uptime;
  if (weapon.dotDps > 0 || (ammo?.dotDps ?? 0) > 0) {
    steps.push(`Debuff damage is ${trim(dotDps)} per second while it is active. It is not added onto every hit.`);
  }

  const mana = sustain(weapon, burstDps, timing.perSecond, manaCost, input);
  if (weapon.damageClass === "magic") {
    steps.push(mana.note);
  }
  if (input.strikingMoment && weapon.damageClass === "melee") notes.push("Striking Moment multiplies the melee hit by 5.");

  return {
    id: weapon.id,
    name: weapon.name,
    damageClass: weapon.damageClass,
    modifierName: legal.name,
    tooltipDamage: tooltip,
    prefixedDamage,
    useTicks: timing.ticks,
    attacksPerSecond: timing.perSecond,
    critChance,
    manaCost,
    armorPenetration: penetration,
    parts,
    dpsBeforeDefense,
    dps: burstDps,
    dotDps,
    burstDps,
    sustainedDps: mana.sustained,
    manaLimited: mana.limited,
    steps,
    notes,
  };
}

function evaluatePart(
  part: AttackPart,
  payload: number,
  tagFlat: number,
  manualTarget: boolean,
  weapon: Weapon,
  input: DpsInput,
  bannerFactor: number,
  attacksPerSecond: number,
  critChance: number,
  penetration: number,
  defense: number,
  summonCount: number,
): PartResult {
  const base = Math.floor(payload * part.factor) + tagFlat;
  const connecting = connectingCount(part, input, manualTarget);
  let rate = attacksPerSecond * connecting;
  if (weapon.scaling === "linear") rate *= summonCount;
  if (part.iframeTicks > 0) rate = Math.min(rate, 60 / part.iframeTicks);
  const rolls = input.variance ? varianceFactors() : [1];
  let nonCritSum = 0;
  let beforeSum = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  let nonCritMin = Number.POSITIVE_INFINITY;
  let nonCritMax = 0;
  let critMin = Number.POSITIVE_INFINITY;
  let critMax = 0;
  for (const factor of rolls) {
    const struck = applyStriking(base, part, weapon, input.strikingMoment, factor, bannerFactor);
    const defended = defenseResult(struck, defense, penetration).damage;
    nonCritSum += defended;
    beforeSum += struck;
    min = Math.min(min, defended);
    nonCritMin = Math.min(nonCritMin, defended);
    nonCritMax = Math.max(nonCritMax, defended);
    const critHit = defended * 2;
    critMin = Math.min(critMin, critHit);
    critMax = Math.max(critMax, critHit);
    if (critChance > 0) max = Math.max(max, critHit);
    else max = Math.max(max, defended);
  }
  const samples = rolls.length;
  const nonCrit = nonCritSum / samples;
  const before = beforeSum / samples;
  const expected = nonCrit * (1 - critChance) + nonCrit * 2 * critChance;
  const nominalStruck = applyStriking(base, part, weapon, input.strikingMoment, 1, bannerFactor);
  const nominal = defenseResult(nominalStruck, defense, penetration);
  return {
    name: part.name,
    base,
    connecting,
    perSecond: rate,
    nominalBefore: nominalStruck,
    nonCrit: nominal.damage,
    critHit: nominal.damage * 2,
    expected,
    min: Number.isFinite(min) ? min : 0,
    max,
    nonCritMin: Number.isFinite(nonCritMin) ? nonCritMin : 0,
    nonCritMax,
    critMin: Number.isFinite(critMin) ? critMin : 0,
    critMax,
    beforeDefense: before * (1 + critChance),
  };
}

function applyStriking(base: number, part: AttackPart, weapon: Weapon, striking: boolean, factor: number, banner: number): number {
  if (!striking || weapon.damageClass !== "melee") {
    return part.delivery === "melee"
      ? roundHalfToEven(base * banner * factor)
      : roundHalfToEven(roundHalfToEven(base * factor) * banner);
  }
  if (part.delivery === "melee") return roundHalfToEven(base * 5 * banner * factor);
  return roundHalfToEven(roundHalfToEven(roundHalfToEven(base * factor) * banner) * 5);
}

function rangedDamage(prefixed: number, rangedMultiplier: number, input: DpsInput, weapon: Weapon, ammo: Ammo | undefined): { tooltip: number; payload: number; steps: string[] } {
  const arrow = weapon.ammo === "arrow";
  const quiver = arrow && input.quiver ? 0.1 : 0;
  const shroomite = input.shroomiteHead ? 1.15 : 1;
  const weaponMultiplier = (rangedMultiplier + quiver) * shroomite;
  const weaponPart = Math.floor(prefixed * weaponMultiplier);
  const archery = arrow && input.archery ? 1.1 : 1;
  const tooltip = Math.floor(prefixed * weaponMultiplier * archery);
  const ammoPart = !ammo ? 0 : ammo.damage > 0 ? Math.floor(ammo.damage * rangedMultiplier) : ammo.damage;
  const extra = input.moltenQuiver && ammo?.id === "wooden-arrow" ? 2 : 0;
  const payload = Math.floor((weaponPart + ammoPart + extra) * archery);
  const steps = [
    `Ranged weapon portion ${weaponPart} = floor(${prefixed} × (${formatFactor(rangedMultiplier)}${quiver ? " + 0.10 quiver" : ""}) × ${formatFactor(shroomite)}).`,
    ammo
      ? `Ammo portion ${ammoPart} = ${ammo.damage > 0 ? `floor(${ammo.damage} × ${formatFactor(rangedMultiplier)})` : `${ammo.damage}, added without the ranged multiplier`}.`
      : "No ammunition selected, so only the weapon portion is included.",
    `Combined hit ${payload} = floor((${weaponPart} + ${ammoPart}${extra ? " + 2 Molten Quiver" : ""}) × ${formatFactor(archery)}). Tooltip damage ${tooltip} leaves the ammo out.`,
  ];
  return { tooltip, payload, steps };
}

function stackedMultipliers(input: DpsInput, damageClass: DamageClass): { total: number; generic: number; specific: number } {
  const generic = percent(input.damage.generic) + (input.wellFed ? 0.05 : 0) + (input.wrath ? 0.1 : 0);
  const specific = percent(input.damage[damageClass])
    + (damageClass === "magic" && input.magicPower ? 0.2 : 0)
    + (damageClass === "ranged" && input.vortexStealth ? 0.8 : 0);
  return { total: 1 + generic + specific, generic, specific };
}

function critChanceFor(weapon: Weapon, modifier: Modifier, input: DpsInput, tag: { damage: number; crit: number } | null): number {
  if (weapon.damageClass === "summon") {
    if (weapon.role === "whip") return 0;
    const sources: number[] = [];
    if (tag && (weapon.role === "minion" || weapon.role === "sentry")) sources.push(clamp(tag.crit, 0, 100) / 100);
    if (input.crit.summon > 0) sources.push(clamp(input.crit.summon, 0, 100) / 100);
    return combineIndependent(sources);
  }
  const points = weapon.crit + modifier.crit + input.crit.generic + input.crit[weapon.damageClass] + (input.rage ? 10 : 0) + (weapon.damageClass === "ranged" && input.vortexStealth ? 20 : 0);
  return clamp(points, 0, 100) / 100;
}

function combineIndependent(chances: number[]): number {
  return 1 - chances.reduce((miss, chance) => miss * (1 - clamp(chance, 0, 1)), 1);
}

function connectingCount(part: AttackPart, input: DpsInput, manualTarget: boolean): number {
  if (input.hitMode === "ideal") return part.ideal;
  if (input.hitMode === "manual" && manualTarget) return clamp(input.manualHits, 0, Math.max(part.ideal, part.typical));
  return part.typical;
}

function projectileTiming(useAnimation: number, useTime: number): { ticks: number; shots: number; perSecond: number } {
  const animation = Math.max(1, useAnimation);
  const shots = Math.max(1, Math.ceil(animation / Math.max(1, useTime)));
  return { ticks: animation, shots, perSecond: (shots * 60) / animation };
}

function sustain(weapon: Weapon, burstDps: number, attacksPerSecond: number, manaCost: number, input: DpsInput): { sustained: number; limited: boolean; note: string } {
  if (weapon.damageClass !== "magic") return { sustained: burstDps, limited: false, note: "" };
  if (input.manaMode === "infinite" || manaCost <= 0) {
    return { sustained: burstDps, limited: false, note: "Infinite mana: sustained DPS matches the burst." };
  }
  const maxMana = clamp(input.maxMana, 0, 2000);
  const shots = Math.floor(maxMana / manaCost);
  if (input.usePotions) {
    return { sustained: burstDps, limited: false, note: "Mana potions keep the weapon firing. Mana Sickness is already in the magic multiplier." };
  }
  if (shots <= 0 || attacksPerSecond <= 0) {
    return { sustained: 0, limited: true, note: "Not enough mana for a cast." };
  }
  const regenStat = Math.floor(maxMana / 7) + 1 + clamp(input.manaRegenBonus, 0, 200);
  const regenPerSecond = regenStat / 2;
  const delay = (maxMana * 0.7) / 60;
  const burstTime = shots / attacksPerSecond;
  const regenTime = regenPerSecond > 0 ? (shots * manaCost) / regenPerSecond : Number.POSITIVE_INFINITY;
  const cycle = burstTime + delay + regenTime;
  const sustained = Number.isFinite(cycle) && cycle > 0 ? burstDps * (burstTime / cycle) : 0;
  return {
    sustained,
    limited: sustained + 0.05 < burstDps,
    note: `Real mana: ${shots} casts empty a ${trim(maxMana)} pool, then regen waits ${trim(delay)}s and refills. Sustained DPS spreads that burst across the whole cycle. Casting cancels regen, so this is not a tick-perfect mana counter.`,
  };
}

function dotUptime(weapon: Weapon, ammo: Ammo | undefined, parts: PartResult[]): number {
  const duration = Math.max(weapon.dotDuration, ammo?.dotDuration ?? 0);
  const rate = parts.reduce((sum, part) => sum + part.perSecond, 0);
  if (duration <= 0 || rate <= 0) return 0;
  return Math.min(1, rate * duration);
}

function summonCount(input: DpsInput): number {
  const bonus = (input.summoningPotion ? 1 : 0) + (input.bewitched ? 1 : 0);
  return clamp(Math.trunc(input.minions) + bonus, 1, 20);
}

function resolveTarget(catalog: DpsCatalog, input: DpsInput): { name: string; boss: boolean; banner: boolean; army: boolean; phases: Phase[]; note: string } {
  if (input.targetId === "custom") {
    const health = clamp(Math.trunc(input.customHealth), 1, 9_999_999);
    const defense = clamp(Math.trunc(input.customDefense), -100, 1000);
    return {
      name: "Custom target",
      boss: false,
      banner: input.banner,
      army: false,
      phases: [{ name: "Custom", health, defense }],
      note: "Custom health and defense. A banner applies only while Banner is on, using the normal-enemy multiplier for this difficulty.",
    };
  }
  const enemy = catalog.enemies.find((entry) => entry.id === input.targetId) ?? catalog.enemies[0];
  const phases = enemy?.phases[input.difficulty] ?? [{ name: "Body", health: 1, defense: 0 }];
  return {
    name: enemy?.name ?? "Target",
    boss: enemy?.boss ?? false,
    banner: Boolean(enemy?.banner && input.banner),
    army: enemy?.army ?? false,
    phases,
    note: enemy?.note ?? "",
  };
}

function bannerMultiplier(input: DpsInput, boss: boolean, banner: boolean, army: boolean): number {
  if (boss || !banner || !input.banner) return 1;
  const expert = input.difficulty === "expert" || input.difficulty === "master" || input.difficulty === "legendary";
  if (army) return expert ? 1.2 : 1.1;
  return expert ? 2 : 1.5;
}

function modifierFits(weapon: Weapon, modifier: Modifier): boolean {
  if (modifier.id === "none") return true;
  if (weapon.knockback <= 0 && modifier.knockback !== 1) return false;
  if (modifier.group === "common") return true;
  if (modifier.group === "melee") return weapon.timing === "melee" || weapon.timing === "whip";
  if (modifier.group === "ranged") return weapon.damageClass === "ranged";
  return weapon.damageClass === "magic";
}

function varianceFactors(): number[] {
  const factors: number[] = [];
  for (let points = 85; points <= 115; points += 1) factors.push(points / 100);
  return factors;
}

function percent(points: number): number {
  return clamp(points, -100, 2000, 0) / 100;
}

function clamp(value: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function formatFactor(value: number): string {
  return trim(value);
}

function formatPercent(value: number): string {
  return `${trim(value * 100)}%`;
}

function trim(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
