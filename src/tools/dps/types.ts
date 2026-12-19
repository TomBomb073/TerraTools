export type DamageClass = "melee" | "ranged" | "magic" | "summon";
export type Difficulty = "journey" | "classic" | "expert" | "master" | "legendary";
export type Delivery = "melee" | "projectile";
export type Timing = "melee" | "whip" | "projectile" | "minion";
export type AmmoKind = "none" | "arrow" | "bullet";
export type Scaling = "none" | "linear" | "dragon";
export type WeaponRole = "weapon" | "whip" | "minion" | "sentry";

export interface AttackPart {
  name: string;
  /** Multiplier applied to the calculated payload. 1.25 is the Meowmere cat. */
  factor: number;
  ideal: number;
  typical: number;
  delivery: Delivery;
  /** Local immunity between hits on one target. 0 means no extra cap. */
  iframeTicks: number;
}

export interface Weapon {
  id: string;
  name: string;
  damageClass: DamageClass;
  role: WeaponRole;
  damage: number;
  useTime: number;
  useAnimation: number;
  knockback: number;
  /** Base critical chance in percentage points. Summon weapons stay at 0. */
  crit: number;
  mana: number;
  autoReuse: boolean;
  reuseDelay: number;
  /** Terra Blade uses 0.75. Every weapon here uses 1. */
  meleeSpeedMultiplier: number;
  ammo: AmmoKind;
  timing: Timing;
  /** Minion hit interval in ticks. 0 uses the weapon timing formula. */
  attackInterval: number;
  armorPenetration: number;
  scaling: Scaling;
  tagDamage: number;
  /** Tag critical chance in percentage points. Applied to minion hits, not the whip swing. */
  tagCrit: number;
  tagDuration: number;
  dotDps: number;
  dotDuration: number;
  parts: AttackPart[];
  note: string;
}

export interface Modifier {
  id: string;
  name: string;
  /** 1.15 means +15% damage. */
  damage: number;
  /** 0.1 means 10% faster, so use time is multiplied by 0.9. */
  speed: number;
  crit: number;
  knockback: number;
  /** 0.9 means −10% mana cost. */
  mana: number;
  group: "common" | "melee" | "ranged" | "magic";
}

export interface Ammo {
  id: string;
  name: string;
  kind: AmmoKind;
  damage: number;
  armorPenetration: number;
  dotDps: number;
  dotDuration: number;
}

export interface Phase {
  name: string;
  health: number;
  defense: number;
}

export interface Enemy {
  id: string;
  name: string;
  boss: boolean;
  banner: boolean;
  army: boolean;
  phases: Record<Difficulty, Phase[]>;
  note: string;
}

export interface BonusPercents {
  generic: number;
  melee: number;
  ranged: number;
  magic: number;
  summon: number;
}

/** Equipped gear. Empty strings are vacant slots. Effects come from these ids. */
export interface Loadout {
  head: string;
  body: string;
  legs: string;
  accessories: string[];
  buffs: string[];
  /** Vortex stealth is a state, available only while the full Vortex set is equipped. */
  vortexStealth: boolean;
}

export interface DpsInput {
  weaponId: string;
  modifierId: string;
  ammoId: string;
  pairedId: string;
  targetId: string;
  customHealth: number;
  customDefense: number;
  difficulty: Difficulty;
  banner: boolean;
  variance: boolean;
  hitMode: "ideal" | "typical" | "manual";
  manualHits: number;
  minions: number;
  sentries: number;
  damage: BonusPercents;
  crit: BonusPercents;
  meleeSpeed: number;
  whipSpeed: number;
  obsidianArmor: boolean;
  armorPenetration: number;
  quiver: boolean;
  shroomiteHead: boolean;
  vortexStealth: boolean;
  archery: boolean;
  moltenQuiver: boolean;
  wellFed: boolean;
  wrath: boolean;
  rage: boolean;
  magicPower: boolean;
  strikingMoment: boolean;
  summoningPotion: boolean;
  bewitched: boolean;
  manaMode: "infinite" | "real";
  maxMana: number;
  manaCostReduction: number;
  manaRegenBonus: number;
  usePotions: boolean;
  /** Magic damage removed while Mana Sickness is up, in percentage points. */
  manaSickness: number;
  loadout: Loadout;
}

export interface PartResult {
  name: string;
  base: number;
  connecting: number;
  perSecond: number;
  nominalBefore: number;
  nonCrit: number;
  critHit: number;
  expected: number;
  min: number;
  max: number;
  /** Lowest and highest non-critical hit across the damage-variance rolls. */
  nonCritMin: number;
  nonCritMax: number;
  /** Lowest and highest critical hit across those same rolls. */
  critMin: number;
  critMax: number;
  beforeDefense: number;
}

export interface WeaponBreakdown {
  id: string;
  name: string;
  damageClass: DamageClass;
  modifierName: string;
  tooltipDamage: number;
  prefixedDamage: number;
  useTicks: number;
  attacksPerSecond: number;
  critChance: number;
  manaCost: number;
  armorPenetration: number;
  parts: PartResult[];
  dpsBeforeDefense: number;
  dps: number;
  dotDps: number;
  burstDps: number;
  sustainedDps: number;
  manaLimited: boolean;
  steps: string[];
  notes: string[];
}

export interface PhaseResult {
  name: string;
  health: number;
  defense: number;
  dps: number;
  seconds: number;
}

export interface DpsResult {
  primary: WeaponBreakdown;
  paired: WeaponBreakdown | null;
  combinedDps: number;
  dotDps: number;
  ttkSeconds: number | null;
  phases: PhaseResult[];
  bannerFactor: number;
  bannerApplied: boolean;
  listedDefense: number;
  effectiveDefense: number;
  armorPenetration: number;
  defenseRemoved: number;
  targetName: string;
  targetNote: string;
  minions: number;
}

export interface DpsCatalog {
  weapons: Weapon[];
  modifiers: Modifier[];
  ammo: Ammo[];
  enemies: Enemy[];
}

export const DIFFICULTIES: Difficulty[] = ["journey", "classic", "expert", "master", "legendary"];

export const EMPTY_BONUSES: BonusPercents = { generic: 0, melee: 0, ranged: 0, magic: 0, summon: 0 };

export const DEFAULT_INPUT: DpsInput = {
  weaponId: "nights-edge",
  modifierId: "none",
  ammoId: "",
  pairedId: "",
  targetId: "blue-slime",
  customHealth: 1000,
  customDefense: 10,
  difficulty: "classic",
  banner: true,
  variance: true,
  hitMode: "typical",
  manualHits: 1,
  minions: 1,
  sentries: 1,
  damage: { ...EMPTY_BONUSES },
  crit: { ...EMPTY_BONUSES },
  meleeSpeed: 0,
  whipSpeed: 0,
  obsidianArmor: false,
  armorPenetration: 0,
  quiver: false,
  shroomiteHead: false,
  vortexStealth: false,
  archery: false,
  moltenQuiver: false,
  wellFed: false,
  wrath: false,
  rage: false,
  magicPower: false,
  strikingMoment: false,
  summoningPotion: false,
  bewitched: false,
  manaMode: "infinite",
  maxMana: 200,
  manaCostReduction: 0,
  manaRegenBonus: 0,
  usePotions: false,
  manaSickness: 0,
  loadout: {
    head: "",
    body: "",
    legs: "",
    accessories: ["", "", "", "", "", "", ""],
    buffs: [],
    vortexStealth: false,
  },
};
