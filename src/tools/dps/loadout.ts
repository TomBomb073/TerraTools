import gearCatalog from "./gear.json";
import { EMPTY_BONUSES, type BonusPercents, type DamageClass, type DpsInput, type Loadout, type Weapon } from "./types";

export const ACCESSORY_SLOTS = 5;

export type GearSlot = "head" | "body" | "legs" | "accessory" | "buff";
export type GearGlyph = "helmet" | "chest" | "legs" | "quiver" | "emblem" | "flask" | "charm";

export interface GearItem {
  id: string;
  name: string;
  slot: GearSlot;
  tags: string[];
  glyph: GearGlyph;
  tint: string;
  /** Inventory sprite filename in public/assets/dps. Empty when the file is missing. */
  icon?: string;
  /** Short lines shown under an equipped slot. Only effects the DPS formula uses. */
  effects: string[];
  /** Longer tooltip lines. Same effects, worded out. */
  details: string[];
  set?: "vortex" | "obsidian";
  applies: (weapon: Weapon, ammoId: string) => boolean;
  apply: (bonus: GearBonus) => void;
}

export interface GearBonus {
  damage: BonusPercents;
  crit: BonusPercents;
  meleeSpeed: number;
  whipSpeed: number;
  armorPenetration: number;
  quiver: boolean;
  moltenQuiver: boolean;
  shroomiteHead: boolean;
  vortexStealth: boolean;
  obsidianArmor: boolean;
  archery: boolean;
  wellFed: boolean;
  wrath: boolean;
  rage: boolean;
  magicPower: boolean;
  strikingMoment: boolean;
  summoningPotion: boolean;
  bewitched: boolean;
}

const always = () => true;
const ranged = (weapon: Weapon) => weapon.damageClass === "ranged";
const arrows = (weapon: Weapon) => weapon.ammo === "arrow";
const wooden = (_weapon: Weapon, ammoId: string) => ammoId === "wooden-arrow";
const magic = (weapon: Weapon) => weapon.damageClass === "magic";
const melee = (weapon: Weapon) => weapon.damageClass === "melee";
const summonGear = (weapon: Weapon) => weapon.role === "minion" || weapon.role === "sentry" || weapon.role === "whip";
const ofClass = (damageClass: DamageClass) => (weapon: Weapon) => weapon.damageClass === damageClass;

const RANGED = "#8eb4ff";
const MELEE = "#edb658";
const MAGIC = "#d7a0ff";
const SUMMON = "#8ed0b0";
const GENERAL = "#e7d7c1";

interface CatalogItem {
  id: string;
  name: string;
  slot: "head" | "body" | "legs" | "accessory";
  tags: string[];
  icon: string;
}

/** Terraria 1.4.6.2 armour and accessories. See gear.json. Bonuses are only the modeled entries below. */
const catalog = gearCatalog as unknown as { items: CatalogItem[] };

const noop = () => {};

interface ModeledGear {
  tags: string[];
  glyph: GearGlyph;
  tint: string;
  effects: string[];
  details: string[];
  set?: "vortex" | "obsidian";
  applies: (weapon: Weapon, ammoId: string) => boolean;
  apply: (bonus: GearBonus) => void;
}

const MODELED: Record<string, ModeledGear> = {
  "shroomite-helmet": {
    tags: ["ranged", "damage"],
    glyph: "helmet",
    tint: RANGED,
    effects: ["+15% ranged damage"],
    details: ["Multiplies the ranged weapon portion by 1.15 while this helmet is equipped."],
    applies: ranged,
    apply: (bonus) => { bonus.shroomiteHead = true; },
  },
  "vortex-helmet": {
    tags: ["ranged"],
    glyph: "helmet",
    tint: RANGED,
    effects: [],
    details: ["One piece of the Vortex set. The full set unlocks the stealth state."],
    set: "vortex",
    applies: always,
    apply: noop,
  },
  "vortex-breastplate": {
    tags: ["ranged"],
    glyph: "chest",
    tint: RANGED,
    effects: [],
    details: ["One piece of the Vortex set. The full set unlocks the stealth state."],
    set: "vortex",
    applies: always,
    apply: noop,
  },
  "vortex-leggings": {
    tags: ["ranged"],
    glyph: "legs",
    tint: RANGED,
    effects: [],
    details: ["One piece of the Vortex set. The full set unlocks the stealth state."],
    set: "vortex",
    applies: always,
    apply: noop,
  },
  "obsidian-outlaw-hat": {
    tags: ["summon"],
    glyph: "helmet",
    tint: SUMMON,
    effects: [],
    details: ["One piece of the Obsidian armor set. The full set adds 15% whip speed."],
    set: "obsidian",
    applies: always,
    apply: noop,
  },
  "obsidian-longcoat": {
    tags: ["summon"],
    glyph: "chest",
    tint: SUMMON,
    effects: [],
    details: ["One piece of the Obsidian armor set. The full set adds 15% whip speed."],
    set: "obsidian",
    applies: always,
    apply: noop,
  },
  "obsidian-pants": {
    tags: ["summon"],
    glyph: "legs",
    tint: SUMMON,
    effects: [],
    details: ["One piece of the Obsidian armor set. The full set adds 15% whip speed."],
    set: "obsidian",
    applies: always,
    apply: noop,
  },
  "magic-quiver": {
    tags: ["ranged", "damage"],
    glyph: "quiver",
    tint: RANGED,
    effects: ["+10% arrow damage"],
    details: ["Adds 10% to arrow damage before the Shroomite multiplier."],
    applies: arrows,
    apply: (bonus) => { bonus.quiver = true; },
  },
  "molten-quiver": {
    tags: ["ranged", "damage"],
    glyph: "quiver",
    tint: MELEE,
    effects: ["+2 damage", "Wooden arrows"],
    details: ["Adds 2 damage when the selected ammo is Wooden Arrows."],
    applies: wooden,
    apply: (bonus) => { bonus.moltenQuiver = true; },
  },
  "warrior-emblem": {
    tags: ["melee", "damage"],
    glyph: "emblem",
    tint: MELEE,
    effects: ["+15% melee damage"],
    details: ["Adds 15% melee damage."],
    applies: ofClass("melee"),
    apply: (bonus) => { bonus.damage.melee += 15; },
  },
  "ranger-emblem": {
    tags: ["ranged", "damage"],
    glyph: "emblem",
    tint: RANGED,
    effects: ["+15% ranged damage"],
    details: ["Adds 15% ranged damage."],
    applies: ofClass("ranged"),
    apply: (bonus) => { bonus.damage.ranged += 15; },
  },
  "sorcerer-emblem": {
    tags: ["magic", "damage"],
    glyph: "emblem",
    tint: MAGIC,
    effects: ["+15% magic damage"],
    details: ["Adds 15% magic damage."],
    applies: ofClass("magic"),
    apply: (bonus) => { bonus.damage.magic += 15; },
  },
  "summoner-emblem": {
    tags: ["summon", "damage"],
    glyph: "emblem",
    tint: SUMMON,
    effects: ["+15% summon damage"],
    details: ["Adds 15% summon damage."],
    applies: ofClass("summon"),
    apply: (bonus) => { bonus.damage.summon += 15; },
  },
  "avenger-emblem": {
    tags: ["general", "damage"],
    glyph: "emblem",
    tint: GENERAL,
    effects: ["+12% damage"],
    details: ["Adds 12% damage for every class."],
    applies: always,
    apply: (bonus) => { bonus.damage.generic += 12; },
  },
  "destroyer-emblem": {
    tags: ["general", "damage", "crit"],
    glyph: "emblem",
    tint: GENERAL,
    effects: ["+10% damage", "+8% crit"],
    details: ["Adds 10% damage and 8% critical chance for every class."],
    applies: always,
    apply: (bonus) => { bonus.damage.generic += 10; bonus.crit.generic += 8; },
  },
};

function glyphFor(slot: GearSlot): GearGlyph {
  if (slot === "head") return "helmet";
  if (slot === "body") return "chest";
  if (slot === "legs") return "legs";
  return "emblem";
}

function tintFor(tags: string[]): string {
  if (tags.includes("melee")) return MELEE;
  if (tags.includes("ranged")) return RANGED;
  if (tags.includes("magic")) return MAGIC;
  if (tags.includes("summon")) return SUMMON;
  return GENERAL;
}

const UNMODELED_NOTE = "Not included in the DPS formula yet.";

function mergeTags(primary: string[] | undefined, extra: string[]): string[] {
  const tags = [...(primary ?? [])];
  for (const tag of extra) {
    if (!tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function fromCatalog(entry: CatalogItem): GearItem {
  const modeled = MODELED[entry.id];
  const tags = mergeTags(modeled?.tags, entry.tags);
  return {
    id: entry.id,
    name: entry.name,
    slot: entry.slot,
    tags,
    glyph: modeled?.glyph ?? glyphFor(entry.slot),
    tint: modeled?.tint ?? tintFor(tags),
    icon: entry.icon,
    effects: modeled?.effects ?? [],
    details: modeled?.details ?? [UNMODELED_NOTE],
    set: modeled?.set,
    applies: modeled?.applies ?? always,
    apply: modeled?.apply ?? noop,
  };
}

export const GEAR: GearItem[] = [
  ...catalog.items.map(fromCatalog),
  {
    id: "archery",
    name: "Archery",
    slot: "buff",
    tags: ["ranged", "damage"],
    glyph: "flask",
    tint: RANGED,
    effects: ["+10% arrow damage"],
    details: ["Multiplies the combined arrow hit by 1.1."],
    applies: arrows,
    apply: (bonus) => { bonus.archery = true; },
  },
  {
    id: "well-fed",
    name: "Well Fed",
    slot: "buff",
    tags: ["damage", "utility"],
    glyph: "flask",
    tint: GENERAL,
    effects: ["+5% damage"],
    details: ["Adds 5% damage."],
    applies: always,
    apply: (bonus) => { bonus.wellFed = true; },
  },
  {
    id: "wrath",
    name: "Wrath",
    slot: "buff",
    tags: ["damage"],
    glyph: "flask",
    tint: MELEE,
    effects: ["+10% damage"],
    details: ["Adds 10% damage."],
    applies: always,
    apply: (bonus) => { bonus.wrath = true; },
  },
  {
    id: "rage",
    name: "Rage",
    slot: "buff",
    tags: ["crit"],
    glyph: "flask",
    tint: MELEE,
    effects: ["+10% crit"],
    details: ["Adds 10% critical chance."],
    applies: always,
    apply: (bonus) => { bonus.rage = true; },
  },
  {
    id: "magic-power",
    name: "Magic Power",
    slot: "buff",
    tags: ["magic", "damage"],
    glyph: "flask",
    tint: MAGIC,
    effects: ["+20% magic damage"],
    details: ["Adds 20% magic damage."],
    applies: magic,
    apply: (bonus) => { bonus.magicPower = true; },
  },
  {
    id: "summoning",
    name: "Summoning",
    slot: "buff",
    tags: ["summon", "utility"],
    glyph: "flask",
    tint: SUMMON,
    effects: ["+1 minion"],
    details: ["Adds one minion slot."],
    applies: summonGear,
    apply: (bonus) => { bonus.summoningPotion = true; },
  },
  {
    id: "bewitched",
    name: "Bewitched",
    slot: "buff",
    tags: ["summon", "utility"],
    glyph: "charm",
    tint: SUMMON,
    effects: ["+1 minion"],
    details: ["Adds one minion slot."],
    applies: summonGear,
    apply: (bonus) => { bonus.bewitched = true; },
  },
  {
    id: "striking-moment",
    name: "Striking Moment",
    slot: "buff",
    tags: ["melee", "damage"],
    glyph: "flask",
    tint: MELEE,
    effects: ["×5 melee hits"],
    details: ["Multiplies a melee hit by 5."],
    applies: melee,
    apply: (bonus) => { bonus.strikingMoment = true; },
  },
];

const SETS = {
  vortex: { head: "vortex-helmet", body: "vortex-breastplate", legs: "vortex-leggings" },
  obsidian: { head: "obsidian-outlaw-hat", body: "obsidian-longcoat", legs: "obsidian-pants" },
} as const;

export const CLASS_EMBLEM: Record<DamageClass, string> = {
  melee: "warrior-emblem",
  ranged: "ranger-emblem",
  magic: "sorcerer-emblem",
  summon: "summoner-emblem",
};

export const PRESET_ACCESSORIES = new Set<string>([...Object.values(CLASS_EMBLEM), "avenger-emblem", "destroyer-emblem"]);

export const ACCESSORY_FILTERS = ["all", "general", "melee", "ranged", "magic", "summon", "damage", "crit", "speed", "utility"] as const;
export const ARMOR_FILTERS = ["all", "melee", "ranged", "magic", "summon"] as const;
export const BUFF_FILTERS = ["all", "damage", "crit", "ranged", "magic", "summon", "utility"] as const;

export const FILTER_LABEL: Record<string, string> = {
  all: "All",
  general: "General",
  melee: "Melee",
  ranged: "Ranged",
  magic: "Magic",
  summon: "Summon",
  damage: "Damage",
  crit: "Crit",
  speed: "Speed",
  utility: "Utility",
};

const SLOT_LABEL: Record<GearSlot, string> = {
  head: "Helmet",
  body: "Chest",
  legs: "Legs",
  accessory: "Accessory",
  buff: "Buff",
};

export function emptyLoadout(): Loadout {
  return { head: "", body: "", legs: "", accessories: ["", "", "", "", ""], buffs: [], vortexStealth: false };
}

export function gearById(id: string): GearItem | undefined {
  return GEAR.find((item) => item.id === id);
}

export function slotLabel(slot: GearSlot): string {
  return SLOT_LABEL[slot];
}

export function filtersFor(slot: GearSlot): readonly string[] {
  if (slot === "accessory") return ACCESSORY_FILTERS;
  if (slot === "buff") return BUFF_FILTERS;
  return ARMOR_FILTERS;
}

export function normalizeSearch(value: string): string {
  return value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function matchesName(name: string, query: string): boolean {
  const normalized = normalizeSearch(query);
  if (!normalized) return true;
  const haystack = normalizeSearch(name);
  if (haystack.replace(/ /g, "").includes(normalized.replace(/ /g, ""))) return true;
  return normalized.split(" ").every((word) => haystack.includes(word));
}

export function pickerItems(slot: GearSlot, query: string, filter: string, taken: string[], current: string): GearItem[] {
  return GEAR.filter((item) => item.slot === slot)
    .filter((item) => item.id === current || !taken.includes(item.id))
    .filter((item) => filter === "all" || item.tags.includes(filter))
    .filter((item) => matchesName(item.name, query));
}

export function setCount(loadout: Loadout, setId: keyof typeof SETS): number {
  const pieces = SETS[setId];
  return (["head", "body", "legs"] as const).filter((slot) => loadout[slot] === pieces[slot]).length;
}

export function setComplete(loadout: Loadout, setId: keyof typeof SETS): boolean {
  return setCount(loadout, setId) === 3;
}

export function contributionLines(item: GearItem, loadout: Loadout, weapon: Weapon, ammoId: string): string[] {
  if (item.set === "vortex") {
    const count = setCount(loadout, "vortex");
    return [count === 3 ? "Stealth unlocked" : `Set ${count}/3`];
  }
  if (item.set === "obsidian") {
    const count = setCount(loadout, "obsidian");
    return [count === 3 ? "Set complete" : `Set ${count}/3`];
  }
  const lines = item.effects.slice(0, 2);
  if (lines.length > 0 && !item.applies(weapon, ammoId)) {
    return [lines[0], "Not this weapon"];
  }
  return lines;
}

const CLASS_TAGS = ["melee", "ranged", "magic", "summon"] as const;

export function pickerLines(item: GearItem): string[] {
  if (item.set === "vortex") return ["Vortex set", "Unlocks stealth"];
  if (item.set === "obsidian") return ["Obsidian set", "+15% whip speed"];
  if (item.effects.length > 0) return item.effects;
  return CLASS_TAGS.filter((tag) => item.tags.includes(tag)).map((tag) => FILTER_LABEL[tag]);
}

export interface LoadoutTotals {
  damage: number;
  crit: number;
  speed: number;
  pen: number;
  extras: string[];
}

export function loadoutTotals(loadout: Loadout, weapon: Weapon, ammoId: string): LoadoutTotals {
  const gear = collectGear(loadout);
  let damage = gear.damage.generic + gear.damage[weapon.damageClass];
  let crit = gear.crit.generic + gear.crit[weapon.damageClass];
  if (gear.wellFed) damage += 5;
  if (gear.wrath) damage += 10;
  if (gear.rage) crit += 10;
  if (weapon.damageClass === "magic" && gear.magicPower) damage += 20;
  if (weapon.damageClass === "ranged" && gear.vortexStealth) {
    damage += 80;
    crit += 20;
  }
  const extras: string[] = [];
  if (weapon.damageClass === "ranged" && gear.shroomiteHead) extras.push("Shroomite ×1.15");
  if (weapon.ammo === "arrow" && gear.archery) extras.push("Archery ×1.1");
  if (weapon.ammo === "arrow" && gear.quiver) extras.push("Quiver +10%");
  if (ammoId === "wooden-arrow" && gear.moltenQuiver) extras.push("Molten +2");
  if (weapon.damageClass === "melee" && gear.strikingMoment) extras.push("Striking ×5");
  const minions = (gear.summoningPotion ? 1 : 0) + (gear.bewitched ? 1 : 0);
  if ((weapon.role === "minion" || weapon.role === "sentry" || weapon.role === "whip") && minions > 0) extras.push(`+${minions} minion`);
  const speed = weapon.timing === "whip" && gear.obsidianArmor ? 15 : 0;
  return { damage, crit, speed, pen: gear.armorPenetration, extras };
}

export function resolveLoadout(input: DpsInput): DpsInput {
  const gear = collectGear(input.loadout ?? emptyLoadout());
  return {
    ...input,
    damage: addBonus(input.damage, gear.damage),
    crit: addBonus(input.crit, gear.crit),
    meleeSpeed: input.meleeSpeed + gear.meleeSpeed,
    whipSpeed: input.whipSpeed + gear.whipSpeed,
    armorPenetration: input.armorPenetration + gear.armorPenetration,
    quiver: gear.quiver,
    moltenQuiver: gear.moltenQuiver,
    shroomiteHead: gear.shroomiteHead,
    vortexStealth: gear.vortexStealth,
    obsidianArmor: gear.obsidianArmor,
    archery: gear.archery,
    wellFed: gear.wellFed,
    wrath: gear.wrath,
    rage: gear.rage,
    magicPower: gear.magicPower,
    strikingMoment: gear.strikingMoment,
    summoningPotion: gear.summoningPotion,
    bewitched: gear.bewitched,
  };
}

export function placeAccessory(loadout: Loadout, id: string, index: number | null): Loadout {
  const accessories = loadout.accessories.map((slot) => (slot === id ? "" : slot));
  while (accessories.length < ACCESSORY_SLOTS) accessories.push("");
  let target = index ?? accessories.findIndex((slot) => !slot);
  if (target < 0 || target >= ACCESSORY_SLOTS) target = ACCESSORY_SLOTS - 1;
  accessories[target] = id;
  return { ...loadout, accessories: accessories.slice(0, ACCESSORY_SLOTS) };
}

export function clearAccessory(loadout: Loadout, index: number): Loadout {
  const accessories = loadout.accessories.slice(0, ACCESSORY_SLOTS);
  while (accessories.length < ACCESSORY_SLOTS) accessories.push("");
  accessories[index] = "";
  return { ...loadout, accessories };
}

export function setBuff(loadout: Loadout, index: number, id: string): Loadout {
  if (index < 0 || index >= loadout.buffs.length) {
    if (loadout.buffs.includes(id)) return loadout;
    return { ...loadout, buffs: [...loadout.buffs, id] };
  }
  const buffs = loadout.buffs.filter((buff) => buff !== id);
  const current = loadout.buffs[index];
  const at = buffs.indexOf(current);
  if (at >= 0) buffs.splice(at, 1, id);
  else buffs.push(id);
  return { ...loadout, buffs };
}

export function clearBuff(loadout: Loadout, index: number): Loadout {
  return { ...loadout, buffs: loadout.buffs.filter((_, slot) => slot !== index) };
}

export function togglePreset(loadout: Loadout, kind: "none" | "emblem" | "avenger" | "destroyer", damageClass: DamageClass): Loadout {
  if (kind === "none") {
    return { ...loadout, accessories: loadout.accessories.map((id) => (PRESET_ACCESSORIES.has(id) ? "" : id)) };
  }
  const id = kind === "emblem" ? CLASS_EMBLEM[damageClass] : kind === "avenger" ? "avenger-emblem" : "destroyer-emblem";
  if (loadout.accessories.includes(id)) {
    return { ...loadout, accessories: loadout.accessories.map((slot) => (slot === id ? "" : slot)) };
  }
  return placeAccessory(loadout, id, null);
}

export function presetFlags(loadout: Loadout, damageClass: DamageClass): { none: boolean; emblem: boolean; avenger: boolean; destroyer: boolean } {
  const equipped = new Set(loadout.accessories.filter(Boolean));
  const emblem = equipped.has(CLASS_EMBLEM[damageClass]);
  const avenger = equipped.has("avenger-emblem");
  const destroyer = equipped.has("destroyer-emblem");
  const anyPreset = loadout.accessories.some((id) => PRESET_ACCESSORIES.has(id));
  return { none: !anyPreset, emblem, avenger, destroyer };
}

export function cleanLoadout(raw: Partial<Loadout> | undefined): Loadout {
  const blank = emptyLoadout();
  if (!raw) return blank;
  const keep = (id: unknown, slot: GearSlot) => {
    if (typeof id !== "string") return "";
    const found = GEAR.find((item) => item.id === id && item.slot === slot);
    return found ? found.id : "";
  };
  const seen = new Set<string>();
  const source = Array.isArray(raw.accessories) ? raw.accessories : [];
  const accessories = blank.accessories.map((_, index) => {
    const id = keep(source[index], "accessory");
    if (!id || seen.has(id)) return "";
    seen.add(id);
    return id;
  });
  const buffs: string[] = [];
  if (Array.isArray(raw.buffs)) {
    for (const id of raw.buffs) {
      const found = keep(id, "buff");
      if (found && !buffs.includes(found)) buffs.push(found);
    }
  }
  return {
    head: keep(raw.head, "head"),
    body: keep(raw.body, "body"),
    legs: keep(raw.legs, "legs"),
    accessories,
    buffs,
    vortexStealth: raw.vortexStealth === true,
  };
}

export function migrateLegacy(saved: Partial<DpsInput>): { loadout: Loadout; damage: BonusPercents; crit: BonusPercents } {
  const damage = { ...EMPTY_BONUSES, ...saved.damage };
  const crit = { ...EMPTY_BONUSES, ...saved.crit };
  const loadout = emptyLoadout();
  if (saved.vortexStealth) {
    loadout.head = "vortex-helmet";
    loadout.body = "vortex-breastplate";
    loadout.legs = "vortex-leggings";
    loadout.vortexStealth = true;
  } else if (saved.obsidianArmor) {
    loadout.head = "obsidian-outlaw-hat";
    loadout.body = "obsidian-longcoat";
    loadout.legs = "obsidian-pants";
  } else if (saved.shroomiteHead) {
    loadout.head = "shroomite-helmet";
  }
  const accessories: string[] = [];
  if (saved.quiver) accessories.push("magic-quiver");
  if (saved.moltenQuiver) accessories.push("molten-quiver");
  const preset = takenPreset(damage, crit);
  if (preset) accessories.push(preset);
  loadout.accessories = [...accessories, "", "", "", "", ""].slice(0, ACCESSORY_SLOTS);
  const buffs: Array<[boolean | undefined, string]> = [
    [saved.archery, "archery"],
    [saved.wellFed, "well-fed"],
    [saved.wrath, "wrath"],
    [saved.rage, "rage"],
    [saved.magicPower, "magic-power"],
    [saved.summoningPotion, "summoning"],
    [saved.bewitched, "bewitched"],
    [saved.strikingMoment, "striking-moment"],
  ];
  loadout.buffs = buffs.filter(([on]) => on).map(([, id]) => id);
  if (!preset) return { loadout, damage, crit };
  return { loadout, damage: { ...EMPTY_BONUSES }, crit: { ...EMPTY_BONUSES } };
}

function takenPreset(damage: BonusPercents, crit: BonusPercents): string | null {
  const keys = ["generic", "melee", "ranged", "magic", "summon"] as const;
  const critClear = keys.every((key) => crit[key] === 0);
  const classKeys = ["melee", "ranged", "magic", "summon"] as const;
  if (critClear && damage.generic === 0) {
    const hot = classKeys.filter((key) => damage[key] === 15);
    const rest = classKeys.filter((key) => damage[key] !== 0 && damage[key] !== 15);
    if (hot.length === 1 && rest.length === 0 && classKeys.every((key) => key === hot[0] || damage[key] === 0)) {
      return CLASS_EMBLEM[hot[0]];
    }
  }
  if (critClear && damage.generic === 12 && classKeys.every((key) => damage[key] === 0)) return "avenger-emblem";
  if (damage.generic === 10 && crit.generic === 8 && classKeys.every((key) => damage[key] === 0) && classKeys.every((key) => crit[key] === 0)) {
    return "destroyer-emblem";
  }
  return null;
}

function collectGear(loadout: Loadout): GearBonus {
  const bonus = emptyBonus();
  const ids = [loadout.head, loadout.body, loadout.legs, ...loadout.accessories, ...loadout.buffs];
  for (const id of ids) {
    const item = id ? gearById(id) : undefined;
    item?.apply(bonus);
  }
  if (setComplete(loadout, "obsidian")) bonus.obsidianArmor = true;
  if (setComplete(loadout, "vortex") && loadout.vortexStealth) bonus.vortexStealth = true;
  return bonus;
}

function emptyBonus(): GearBonus {
  return {
    damage: { ...EMPTY_BONUSES },
    crit: { ...EMPTY_BONUSES },
    meleeSpeed: 0,
    whipSpeed: 0,
    armorPenetration: 0,
    quiver: false,
    moltenQuiver: false,
    shroomiteHead: false,
    vortexStealth: false,
    obsidianArmor: false,
    archery: false,
    wellFed: false,
    wrath: false,
    rage: false,
    magicPower: false,
    strikingMoment: false,
    summoningPotion: false,
    bewitched: false,
  };
}

function addBonus(left: BonusPercents, right: BonusPercents): BonusPercents {
  return {
    generic: left.generic + right.generic,
    melee: left.melee + right.melee,
    ranged: left.ranged + right.ranged,
    magic: left.magic + right.magic,
    summon: left.summon + right.summon,
  };
}
