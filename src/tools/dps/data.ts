import type { Ammo, Difficulty, Enemy, Modifier, Phase, Weapon } from "./types";
import generatedWeapons from "./weapons.json";

const one = (name: string, factor = 1, delivery: Weapon["parts"][number]["delivery"] = "melee"): Weapon["parts"] => [
  { name, factor, ideal: 1, typical: 1, delivery, iframeTicks: 0 },
];

function flat(health: number, defense: number, name = "Body"): Record<Difficulty, Phase[]> {
  const phases = [{ name, health, defense }];
  return { journey: phases, classic: phases, expert: phases, master: phases, legendary: phases };
}

export const MODIFIERS: Modifier[] = [
  { id: "none", name: "No modifier", damage: 1, speed: 0, crit: 0, knockback: 1, mana: 1, group: "common" },
  { id: "legendary", name: "Legendary", damage: 1.15, speed: 0.1, crit: 5, knockback: 1.15, mana: 1, group: "melee" },
  { id: "unreal", name: "Unreal", damage: 1.15, speed: 0.1, crit: 5, knockback: 1.15, mana: 1, group: "ranged" },
  { id: "mythical", name: "Mythical", damage: 1.15, speed: 0.1, crit: 5, knockback: 1.15, mana: 0.9, group: "magic" },
  { id: "godly", name: "Godly", damage: 1.15, speed: 0, crit: 5, knockback: 1.15, mana: 1, group: "common" },
  { id: "demonic", name: "Demonic", damage: 1.15, speed: 0, crit: 5, knockback: 1, mana: 1, group: "common" },
  { id: "ruthless", name: "Ruthless", damage: 1.18, speed: 0, crit: 0, knockback: 0.9, mana: 1, group: "common" },
  { id: "superior", name: "Superior", damage: 1.1, speed: 0, crit: 3, knockback: 1.1, mana: 1, group: "common" },
  { id: "deadly", name: "Deadly", damage: 1.1, speed: 0.1, crit: 0, knockback: 1, mana: 1, group: "common" },
  { id: "rapid", name: "Rapid", damage: 1, speed: 0.15, crit: 0, knockback: 1, mana: 1, group: "ranged" },
  { id: "quick", name: "Quick", damage: 1, speed: 0.1, crit: 0, knockback: 1, mana: 1, group: "common" },
  { id: "hurtful", name: "Hurtful", damage: 1.1, speed: 0, crit: 0, knockback: 1, mana: 1, group: "common" },
  { id: "keen", name: "Keen", damage: 1, speed: 0, crit: 3, knockback: 1, mana: 1, group: "common" },
  { id: "zealous", name: "Zealous", damage: 1, speed: 0, crit: 5, knockback: 1, mana: 1, group: "common" },
  { id: "light", name: "Light", damage: 1, speed: 0.15, crit: 0, knockback: 0.9, mana: 1, group: "melee" },
  { id: "sharp", name: "Sharp", damage: 1.15, speed: 0, crit: 0, knockback: 1, mana: 1, group: "melee" },
  { id: "masterful", name: "Masterful", damage: 1.15, speed: 0, crit: 0, knockback: 1.05, mana: 0.85, group: "magic" },
  { id: "adept", name: "Adept", damage: 1, speed: 0, crit: 0, knockback: 1, mana: 0.85, group: "magic" },
  { id: "slow", name: "Slow", damage: 1, speed: -0.15, crit: 0, knockback: 1, mana: 1, group: "common" },
  { id: "broken", name: "Broken", damage: 0.7, speed: 0, crit: 0, knockback: 0.8, mana: 1, group: "common" },
];

export const AMMO: Ammo[] = [
  { id: "wooden-arrow", name: "Wooden Arrow", kind: "arrow", damage: 5, armorPenetration: 0, dotDps: 0, dotDuration: 0 },
  { id: "musket-ball", name: "Musket Ball", kind: "bullet", damage: 7, armorPenetration: 0, dotDps: 0, dotDuration: 0 },
  { id: "silver-bullet", name: "Silver Bullet", kind: "bullet", damage: 9, armorPenetration: 0, dotDps: 0, dotDuration: 0 },
  { id: "chlorophyte-bullet", name: "Chlorophyte Bullet", kind: "bullet", damage: 10, armorPenetration: 0, dotDps: 0, dotDuration: 0 },
];

export const WEAPONS: Weapon[] = [
  {
    id: "copper-shortsword",
    name: "Copper Shortsword",
    damageClass: "melee",
    role: "weapon",
    damage: 5,
    useTime: 13,
    useAnimation: 13,
    knockback: 4,
    crit: 4,
    mana: 0,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: "melee",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Stab", 1, "projectile"),
    note: "One stab per swing. It does not autoswing.",
  },
  {
    id: "nights-edge",
    name: "Night's Edge",
    damageClass: "melee",
    role: "weapon",
    damage: 40,
    useTime: 25,
    useAnimation: 25,
    knockback: 4.5,
    crit: 4,
    mana: 0,
    autoReuse: true,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: "melee",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Swing", 1, "projectile"),
    note: "The two auras cannot both hit the same enemy, so one target takes a single hit per swing.",
  },
  {
    id: "meowmere",
    name: "Meowmere",
    damageClass: "melee",
    role: "weapon",
    damage: 200,
    useTime: 14,
    useAnimation: 14,
    knockback: 6.5,
    crit: 4,
    mana: 0,
    autoReuse: true,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: "melee",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: [
      { name: "Cat head", factor: 1.25, ideal: 1, typical: 1, delivery: "projectile", iframeTicks: 10 },
      { name: "Swing", factor: 1, ideal: 1, typical: 0, delivery: "melee", iframeTicks: 0 },
    ],
    note: "Typical counts the cat head, which deals 125% and has 10 ticks of local immunity. Ideal also counts the sword connecting. Bounce explosions are not included.",
  },
  {
    id: "wooden-bow",
    name: "Wooden Bow",
    damageClass: "ranged",
    role: "weapon",
    damage: 4,
    useTime: 30,
    useAnimation: 30,
    knockback: 0,
    crit: 4,
    mana: 0,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "arrow",
    timing: "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Arrow", 1, "projectile"),
    note: "No knockback, so reforges that change knockback are unavailable. Demonic is the best it can roll.",
  },
  {
    id: "musket",
    name: "Musket",
    damageClass: "ranged",
    role: "weapon",
    damage: 31,
    useTime: 32,
    useAnimation: 32,
    knockback: 5.25,
    crit: 12,
    mana: 0,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "bullet",
    timing: "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Shot", 1, "projectile"),
    note: "Built-in 12% critical chance. It does not autofire.",
  },
  {
    id: "megashark",
    name: "Megashark",
    damageClass: "ranged",
    role: "weapon",
    damage: 25,
    useTime: 7,
    useAnimation: 7,
    knockback: 1,
    crit: 4,
    mana: 0,
    autoReuse: true,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "bullet",
    timing: "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Bullet", 1, "projectile"),
    note: "One bullet per use. Ammo conservation is not modeled; every shot still deals its damage.",
  },
  {
    id: "uzi",
    name: "Uzi",
    damageClass: "ranged",
    role: "weapon",
    damage: 30,
    useTime: 9,
    useAnimation: 9,
    knockback: 3.5,
    crit: 4,
    mana: 0,
    autoReuse: true,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "bullet",
    timing: "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Bullet", 1, "projectile"),
    note: "Single bullet per shot.",
  },
  {
    id: "chlorophyte-shotbow",
    name: "Chlorophyte Shotbow",
    damageClass: "ranged",
    role: "weapon",
    damage: 34,
    useTime: 19,
    useAnimation: 19,
    knockback: 2.75,
    crit: 4,
    mana: 0,
    autoReuse: true,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "arrow",
    timing: "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: [{ name: "Arrow", factor: 1, ideal: 3, typical: 2.33, delivery: "projectile", iframeTicks: 0 }],
    note: "Fires 2 or 3 arrows and averages 2.33. Piercing arrows only hurt each enemy once; set the hit rate to 1 for those.",
  },
  {
    id: "demon-scythe",
    name: "Demon Scythe",
    damageClass: "magic",
    role: "weapon",
    damage: 35,
    useTime: 20,
    useAnimation: 20,
    knockback: 5,
    crit: 4,
    mana: 14,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: "projectile",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: [{ name: "Scythe", factor: 1, ideal: 5, typical: 3, delivery: "projectile", iframeTicks: 10 }],
    note: "Each sickle can hit 5 times, but one enemy has 10 ticks of immunity. Typical assumes 3 of those hits connect. The cap is 6 hits per second.",
  },
  {
    id: "stardust-dragon",
    name: "Stardust Dragon",
    damageClass: "summon",
    role: "minion",
    damage: 40,
    useTime: 36,
    useAnimation: 36,
    knockback: 2,
    crit: 0,
    mana: 0,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: "minion",
    attackInterval: 7,
    armorPenetration: 0,
    scaling: "dragon",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Dragon", 1, "projectile"),
    note: "One dragon grows with extra slots. Segments add 23% of the tooltip damage each, and every segment shares a 7-tick immunity, so more slots raise damage instead of attack speed.",
  },
  {
    id: "kaleidoscope",
    name: "Kaleidoscope",
    damageClass: "summon",
    role: "whip",
    damage: 170,
    useTime: 30,
    useAnimation: 30,
    knockback: 4,
    crit: 0,
    mana: 0,
    autoReuse: false,
    reuseDelay: 0,
    meleeSpeedMultiplier: 1,
    ammo: "none",
    timing: "whip",
    attackInterval: 0,
    armorPenetration: 0,
    scaling: "none",
    tagDamage: 20,
    tagCrit: 10,
    tagDuration: 4,
    dotDps: 0,
    dotDuration: 0,
    parts: one("Whip", 1, "projectile"),
    note: "The whip's own hits do not crit. A tagged enemy takes +20 damage from summon hits and those hits gain 10% critical chance. Pair a minion to see that contribution.",
  },
];

export const ENEMIES: Enemy[] = [
  {
    id: "blue-slime",
    name: "Blue Slime",
    boss: false,
    banner: true,
    army: false,
    phases: flat(25, 0),
    note: "Health and defense stay at the Classic figures. Higher difficulties still change the banner multiplier.",
  },
  {
    id: "demon-eye",
    name: "Demon Eye",
    boss: false,
    banner: true,
    army: false,
    phases: flat(60, 2),
    note: "Health and defense stay at the Classic figures. A banner applies when it is turned on.",
  },
  {
    id: "eater-of-souls",
    name: "Eater of Souls",
    boss: false,
    banner: true,
    army: false,
    phases: flat(40, 8),
    note: "Health and defense stay at the Classic figures.",
  },
  {
    id: "eye-phase-1",
    name: "Eye of Cthulhu, phase 1",
    boss: true,
    banner: false,
    army: false,
    phases: {
      journey: [{ name: "Phase 1", health: 1400, defense: 12 }],
      classic: [{ name: "Phase 1", health: 1400, defense: 12 }],
      expert: [{ name: "Phase 1", health: 1274, defense: 12 }],
      master: [{ name: "Phase 1", health: 1625, defense: 12 }],
      legendary: [{ name: "Phase 1", health: 1625, defense: 12 }],
    },
    note: "Health until the eye transforms. Classic transforms at half. Expert and Master transform at 65%. No banner.",
  },
  {
    id: "eye-phase-2",
    name: "Eye of Cthulhu, phase 2",
    boss: true,
    banner: false,
    army: false,
    phases: {
      journey: [{ name: "Phase 2", health: 1400, defense: 0 }],
      classic: [{ name: "Phase 2", health: 1400, defense: 0 }],
      expert: [{ name: "Phase 2", health: 2366, defense: 0 }],
      master: [{ name: "Phase 2", health: 3016, defense: 0 }],
      legendary: [{ name: "Phase 2", health: 3016, defense: 0 }],
    },
    note: "Second form at 0 defense. The Expert and Master enrage, with negative defense at the very end, is included in the full fight.",
  },
  {
    id: "eye-of-cthulhu",
    name: "Eye of Cthulhu, full fight",
    boss: true,
    banner: false,
    army: false,
    phases: {
      journey: [
        { name: "Phase 1", health: 1400, defense: 12 },
        { name: "Phase 2", health: 1400, defense: 0 },
      ],
      classic: [
        { name: "Phase 1", health: 1400, defense: 12 },
        { name: "Phase 2", health: 1400, defense: 0 },
      ],
      expert: [
        { name: "Phase 1", health: 1274, defense: 12 },
        { name: "Phase 2", health: 1930, defense: 0 },
        { name: "Below 12% health", health: 291, defense: -15 },
        { name: "Below 4% health", health: 145, defense: -30 },
      ],
      master: [
        { name: "Phase 1", health: 1625, defense: 12 },
        { name: "Phase 2", health: 2460, defense: 0 },
        { name: "Below 12% health", health: 371, defense: -15 },
        { name: "Below 4% health", health: 185, defense: -30 },
      ],
      legendary: [
        { name: "Phase 1", health: 1625, defense: 12 },
        { name: "Phase 2", health: 2460, defense: 0 },
        { name: "Below 12% health", health: 371, defense: -15 },
        { name: "Below 4% health", health: 185, defense: -30 },
      ],
    },
    note: "Each phase uses its own defense. Legendary uses the Master health figures. For the Worthy can raise health further than this.",
  },
];

interface GeneratedWeapon {
  id: string;
  name: string;
  damageClass: Weapon["damageClass"];
  role: Weapon["role"];
  damage: number;
  useTime: number;
  useAnimation: number;
  knockback: number;
  crit: number;
  mana: number;
  autoReuse: boolean;
  reuseDelay: number;
  ammo: Weapon["ammo"];
  timing: Weapon["timing"];
  armorPenetration: number;
  note: string;
}

function fromGenerated(entry: GeneratedWeapon): Weapon {
  return {
    ...entry,
    meleeSpeedMultiplier: entry.id === "terra-blade" ? 0.75 : 1,
    attackInterval: 0,
    scaling: "none",
    tagDamage: 0,
    tagCrit: 0,
    tagDuration: 0,
    dotDps: 0,
    dotDuration: 0,
    parts: one(entry.role === "whip" ? "Whip" : "Hit", 1, entry.timing === "melee" ? "melee" : "projectile"),
  };
}

const curatedIds = new Set(WEAPONS.map((weapon) => weapon.id));
const generated = (generatedWeapons as GeneratedWeapon[])
  .filter((weapon) => !curatedIds.has(weapon.id))
  .map(fromGenerated);

export const WEAPON_LIST: Weapon[] = [...WEAPONS, ...generated];

export const DPS_CATALOG = { weapons: WEAPON_LIST, modifiers: MODIFIERS, ammo: AMMO, enemies: ENEMIES };

export function weaponById(id: string): Weapon | undefined {
  return WEAPON_LIST.find((weapon) => weapon.id === id);
}

export function defaultAmmoId(weapon: Weapon | undefined): string {
  if (!weapon || weapon.ammo === "none") return "";
  return weapon.ammo === "arrow" ? "wooden-arrow" : "musket-ball";
}

export function modifiersFor(weapon: Weapon): Modifier[] {
  return MODIFIERS.filter((modifier) => {
    if (modifier.id === "none") return true;
    if (weapon.knockback <= 0 && modifier.knockback !== 1) return false;
    if (modifier.group === "common") return true;
    if (modifier.group === "melee") return weapon.timing === "melee" || weapon.timing === "whip";
    if (modifier.group === "ranged") return weapon.damageClass === "ranged";
    return weapon.damageClass === "magic";
  });
}

export function recommendedModifier(weapon: Weapon): string {
  const legal = new Set(modifiersFor(weapon).map((modifier) => modifier.id));
  const preferred = weapon.knockback <= 0 && weapon.damageClass === "ranged"
    ? "demonic"
    : weapon.timing === "whip" || weapon.damageClass === "melee"
      ? "legendary"
      : weapon.damageClass === "ranged"
        ? "unreal"
        : weapon.damageClass === "magic"
          ? "mythical"
          : "ruthless";
  return legal.has(preferred) ? preferred : "none";
}

export function modifierSummary(modifier: Modifier): string {
  if (modifier.id === "none") return "Base weapon stats.";
  const parts: string[] = [];
  if (modifier.damage !== 1) parts.push(`${signed(Math.round((modifier.damage - 1) * 100))}% damage`);
  if (modifier.speed !== 0) parts.push(`${signed(Math.round(modifier.speed * 100))}% speed`);
  if (modifier.crit !== 0) parts.push(`${signed(modifier.crit)}% crit`);
  if (modifier.knockback !== 1) parts.push(`${signed(Math.round((modifier.knockback - 1) * 100))}% knockback`);
  if (modifier.mana !== 1) parts.push(`${signed(Math.round((modifier.mana - 1) * 100))}% mana cost`);
  return parts.join(", ");
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

export function searchWeapons(query: string): Weapon[] {
  const text = normalize(query);
  if (!text) return [];
  const tokens = text.split(" ").filter(Boolean);
  return WEAPON_LIST.filter((weapon) => {
    const name = normalize(weapon.name);
    return name.includes(text) || tokens.every((token) => name.includes(token));
  }).slice(0, 12);
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
