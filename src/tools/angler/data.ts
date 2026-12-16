/**
 * Angler quest reward reference.
 *
 * Authoritative page: https://terraria.wiki.gg/wiki/Angler
 * (Desktop, Console, and Mobile). The wiki cites Desktop 1.4.5.8 methods
 * GetAnglerReward, GetAnglerRewardRarityMultiplier, GetAnglerReward_MainReward,
 * DropAnglerAccByMissing, GetAnglerReward_Decoration, GetAnglerReward_Money,
 * and GetAnglerReward_Bait. It also notes that the current Desktop version
 * at the time of that citation is 1.4.6.2, so later patches could differ.
 *
 * The coin prose formula on that page prints 0.0015. The wiki's own example
 * table is generated with 0.015, and that constant is what reproduces the
 * published coin amounts and the stated average of about 1.41 silver per quest.
 * This tool uses 0.015.
 */

export const ANGLER_SOURCE = {
  wiki: "https://terraria.wiki.gg/wiki/Angler",
  citedCode: "Desktop 1.4.5.8",
  wikiDesktopNote: "1.4.6.2",
} as const;

export type NodeKind = "guaranteed" | "eligible" | "achievement" | "marker";

export interface TimelineNode {
  id: string;
  quest: number;
  kind: NodeKind;
  title: string;
  itemId?: string;
  hardmodeOnly?: boolean;
  /** One short line on the node. Longer copy lives in the detail panel. */
  line: string;
}

export interface StageBand {
  id: string;
  label: string;
  from: number;
  to: number | null;
}

/** UX groupings only. Terraria does not name these stages. */
export const STAGES: StageBand[] = [
  { id: "early", label: "Early questing", from: 1, to: 10 },
  { id: "gear", label: "Angler gear", from: 10, to: 20 },
  { id: "utility", label: "Major utility rewards", from: 20, to: 30 },
  { id: "improved", label: "Improved random rewards", from: 30, to: 75 },
  { id: "late", label: "Late questing", from: 75, to: 150 },
  { id: "end", label: "Endgame and completion", from: 150, to: null },
];

export const TIMELINE: TimelineNode[] = [
  { id: "quest-1", quest: 1, kind: "achievement", title: "Servant-in-Training", line: "First quest achievement" },
  { id: "fuzzy-carrot", quest: 5, kind: "guaranteed", itemId: "fuzzy-carrot", title: "Fuzzy Carrot", line: "Guaranteed mount" },
  { id: "angler-hat", quest: 10, kind: "guaranteed", itemId: "angler-hat", title: "Angler Hat", line: "Guaranteed vanity" },
  { id: "quest-10-achievement", quest: 10, kind: "achievement", title: "Good Little Slave", line: "10th quest achievement" },
  { id: "unlock-11", quest: 11, kind: "eligible", title: "Utility pool opens", line: "Fin Wings, Bottomless Water Bucket, and Super Absorbant Sponge can roll" },
  { id: "angler-vest", quest: 15, kind: "guaranteed", itemId: "angler-vest", title: "Angler Vest", line: "Guaranteed vanity" },
  { id: "angler-pants", quest: 20, kind: "guaranteed", itemId: "angler-pants", title: "Angler Pants", line: "Guaranteed vanity" },
  { id: "bottomless-water-bucket", quest: 25, kind: "guaranteed", itemId: "bottomless-water-bucket", title: "Bottomless Water Bucket", line: "Guaranteed utility" },
  { id: "quest-25-achievement", quest: 25, kind: "achievement", title: "Trout Monkey", line: "25th quest achievement" },
  { id: "hotline", quest: 26, kind: "eligible", itemId: "hotline-fishing-hook", hardmodeOnly: true, title: "Hotline Fishing Hook", line: "Hardmode random reward becomes eligible" },
  { id: "golden-fishing-rod", quest: 30, kind: "guaranteed", itemId: "golden-fishing-rod", title: "Golden Fishing Rod", line: "Guaranteed fishing pole" },
  { id: "quest-50", quest: 50, kind: "achievement", title: "Fast and Fishious", line: "50th quest achievement. Chance multiplier changes here." },
  { id: "golden-rod-random", quest: 76, kind: "eligible", itemId: "golden-fishing-rod", title: "Golden Fishing Rod", line: "Enters the random pool" },
  { id: "quest-100", quest: 100, kind: "marker", title: "Decoration rewards", line: "A decoration becomes guaranteed. Chance multiplier changes again." },
  { id: "quest-150", quest: 150, kind: "marker", title: "Chance multiplier floor", line: "From quest 151 on, the base multiplier stays at 0.15." },
  { id: "supreme", quest: 200, kind: "achievement", title: "Supreme Helper Minion!", line: "200 quests, counted across every character" },
  { id: "bait-stack", quest: 249, kind: "marker", title: "Full bait stack", line: "A bait reward is 7 bait from this quest on" },
];

export interface FixedReward {
  id: string;
  name: string;
  quest: number;
  icon: string;
}

export const FIXED_REWARDS: FixedReward[] = [
  { id: "fuzzy-carrot", name: "Fuzzy Carrot", quest: 5, icon: "fuzzy-carrot" },
  { id: "angler-hat", name: "Angler Hat", quest: 10, icon: "angler-hat" },
  { id: "angler-vest", name: "Angler Vest", quest: 15, icon: "angler-vest" },
  { id: "angler-pants", name: "Angler Pants", quest: 20, icon: "angler-pants" },
  { id: "bottomless-water-bucket", name: "Bottomless Water Bucket", quest: 25, icon: "bottomless-water-bucket" },
  { id: "golden-fishing-rod", name: "Golden Fishing Rod", quest: 30, icon: "golden-fishing-rod" },
];

export interface RandomReward {
  id: string;
  name: string;
  /** Base denominator p in a 1/p roll. Omitted for the accessory group and the potion fallback. */
  denominator?: number;
  minQuest?: number;
  hardmodeOnly?: boolean;
  icon: string;
  note: string;
}

/**
 * Order is the wiki's main-reward order. A successful row ends the main reward.
 * Rows whose conditions fail are skipped and do not consume the roll.
 */
export const RANDOM_REWARDS: RandomReward[] = [
  { id: "golden-fishing-rod-random", name: "Golden Fishing Rod", denominator: 250, minQuest: 76, icon: "golden-fishing-rod", note: "The same rod is guaranteed at quest 30. This row is a later duplicate." },
  { id: "hotline-fishing-hook", name: "Hotline Fishing Hook", denominator: 100, minQuest: 26, hardmodeOnly: true, icon: "hotline-fishing-hook", note: "Hardmode only." },
  { id: "fin-wings", name: "Fin Wings", denominator: 70, minQuest: 11, hardmodeOnly: true, icon: "fin-wings", note: "Hardmode only." },
  { id: "bottomless-water-bucket-random", name: "Bottomless Water Bucket", denominator: 70, minQuest: 11, icon: "bottomless-water-bucket", note: "Also guaranteed at quest 25." },
  { id: "super-absorbant-sponge", name: "Super Absorbant Sponge", denominator: 70, minQuest: 11, icon: "super-absorbant-sponge", note: "Wiki spelling is Absorbant." },
  { id: "golden-bug-net", name: "Golden Bug Net", denominator: 80, icon: "golden-bug-net", note: "No quest-count gate." },
  { id: "fish-hook", name: "Fish Hook", denominator: 60, icon: "fish-hook", note: "No quest-count gate." },
  { id: "minecarp", name: "Minecarp", denominator: 60, icon: "minecarp", note: "No quest-count gate." },
  { id: "mermaid-set", name: "Mermaid set", denominator: 80, icon: "mermaid-hair", note: "All 3 pieces at once." },
  { id: "fish-costume-set", name: "Fish Costume set", denominator: 80, icon: "fish-costume-mask", note: "All 3 pieces at once." },
];

export const ACCESSORY_POOL = [
  { id: "high-test-fishing-line", name: "High Test Fishing Line", icon: "high-test-fishing-line", group: "fishing" },
  { id: "angler-earring", name: "Angler Earring", icon: "angler-earring", group: "fishing" },
  { id: "tackle-box", name: "Tackle Box", icon: "tackle-box", group: "fishing" },
  { id: "fishermans-pocket-guide", name: "Fisherman's Pocket Guide", icon: "fishermans-pocket-guide", group: "info" },
  { id: "weather-radio", name: "Weather Radio", icon: "weather-radio", group: "info" },
  { id: "sextant", name: "Sextant", icon: "sextant", group: "info" },
  { id: "fishing-bobber", name: "Fishing Bobber", icon: "fishing-bobber", group: "bobber" },
] as const;

export const ACCESSORY_UPGRADES = [
  {
    id: "tackle-bag",
    name: "Angler Tackle Bag or Lavaproof Tackle Bag",
    removes: ["high-test-fishing-line", "angler-earring", "tackle-box"],
  },
  {
    id: "fish-finder",
    name: "Fish Finder, PDA, Cell Phone, or any Shellphone",
    removes: ["fishermans-pocket-guide", "weather-radio", "sextant"],
  },
  {
    id: "upgraded-bobber",
    name: "Glowing or moss Fishing Bobber",
    removes: ["fishing-bobber"],
  },
] as const;

export const POTION_FALLBACK = ["Fishing Potion", "Sonar Potion", "Crate Potion"];

export const DECORATIONS = [
  "Life Preserver",
  "Ship's Wheel",
  "Compass Rose",
  "Wall Anchor",
  "Pillagin' Me Pixels",
  "Treasure Map",
  "Goldfish Trophy",
  "Bunnyfish Trophy",
  "Swordfish Trophy",
  "Sharkteeth Trophy",
  "Ship in a Bottle",
  "Seaweed Planter",
  "Not So Lost In Paradise",
  "Crustography",
  "Fangs",
  "What Lurks Below",
  "Couch Gag",
  "Silent Fish",
  "The Duke",
];

export const ACHIEVEMENTS = [
  { quest: 1, name: "Servant-in-Training", detail: "Complete your 1st quest for the angler." },
  { quest: 10, name: "Good Little Slave", detail: "Complete your 10th quest for the angler." },
  { quest: 25, name: "Trout Monkey", detail: "Complete your 25th quest for the angler." },
  { quest: 50, name: "Fast and Fishious", detail: "Complete your 50th quest for the angler." },
  { quest: 200, name: "Supreme Helper Minion!", detail: "Complete a grand total of 200 quests for the angler." },
  { quest: 30, name: "Glorious Golden Pole", detail: "Obtain a Golden Fishing Rod from the Angler. The guarantee is quest 30. A later duplicate can also roll." },
];

export const BAIT = [
  { id: "master-bait", name: "Master Bait", denominator: 15, icon: "master-bait" },
  { id: "journeyman-bait", name: "Journeyman Bait", denominator: 5, icon: "journeyman-bait" },
  { id: "apprentice-bait", name: "Apprentice Bait", icon: "apprentice-bait" },
] as const;

export const HAPPINESS_PRESETS = [
  { id: "max", label: "Maximum happiness", price: 0.75, hint: "75% purchase price. Ocean, with liked neighbors, and away from the Desert." },
  { id: "neutral", label: "Neutral", price: 1, hint: "100% purchase price." },
  { id: "low", label: "Low happiness", price: 1.5, hint: "150% purchase price. The wiki's minimum used in the chance examples." },
] as const;

/** Price modifier when buying. Lower happiness makes this number larger and random rewards less likely. */
export function presetPrice(id: (typeof HAPPINESS_PRESETS)[number]["id"]): number {
  return HAPPINESS_PRESETS.find((preset) => preset.id === id)?.price ?? 1;
}
