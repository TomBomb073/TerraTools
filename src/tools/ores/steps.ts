export interface OreStep {
  id: string;
  order: number;
  phase: "Pre-Hardmode" | "Hardmode";
  name: string;
  found: string;
  bars: string;
  pick: string;
  makes: string[];
  next: string;
}

export interface OreItem {
  id: string;
  name: string;
  kind: "ore" | "bar";
}

export const ORE_ITEMS: Record<string, OreItem[]> = {
  "copper-tin": [
    { id: "copper-ore", name: "Copper Ore", kind: "ore" },
    { id: "tin-ore", name: "Tin Ore", kind: "ore" },
    { id: "copper-bar", name: "Copper Bar", kind: "bar" },
    { id: "tin-bar", name: "Tin Bar", kind: "bar" },
  ],
  "iron-lead": [
    { id: "iron-ore", name: "Iron Ore", kind: "ore" },
    { id: "lead-ore", name: "Lead Ore", kind: "ore" },
    { id: "iron-bar", name: "Iron Bar", kind: "bar" },
    { id: "lead-bar", name: "Lead Bar", kind: "bar" },
  ],
  "silver-tungsten": [
    { id: "silver-ore", name: "Silver Ore", kind: "ore" },
    { id: "tungsten-ore", name: "Tungsten Ore", kind: "ore" },
    { id: "silver-bar", name: "Silver Bar", kind: "bar" },
    { id: "tungsten-bar", name: "Tungsten Bar", kind: "bar" },
  ],
  "gold-platinum": [
    { id: "gold-ore", name: "Gold Ore", kind: "ore" },
    { id: "platinum-ore", name: "Platinum Ore", kind: "ore" },
    { id: "gold-bar", name: "Gold Bar", kind: "bar" },
    { id: "platinum-bar", name: "Platinum Bar", kind: "bar" },
  ],
  meteorite: [
    { id: "meteorite-ore", name: "Meteorite", kind: "ore" },
    { id: "meteorite-bar", name: "Meteorite Bar", kind: "bar" },
  ],
  "demonite-crimtane": [
    { id: "demonite-ore", name: "Demonite Ore", kind: "ore" },
    { id: "crimtane-ore", name: "Crimtane Ore", kind: "ore" },
    { id: "demonite-bar", name: "Demonite Bar", kind: "bar" },
    { id: "crimtane-bar", name: "Crimtane Bar", kind: "bar" },
  ],
  hellstone: [
    { id: "hellstone-ore", name: "Hellstone", kind: "ore" },
    { id: "hellstone-bar", name: "Hellstone Bar", kind: "bar" },
  ],
  "cobalt-palladium": [
    { id: "cobalt-ore", name: "Cobalt Ore", kind: "ore" },
    { id: "palladium-ore", name: "Palladium Ore", kind: "ore" },
    { id: "cobalt-bar", name: "Cobalt Bar", kind: "bar" },
    { id: "palladium-bar", name: "Palladium Bar", kind: "bar" },
  ],
  "mythril-orichalcum": [
    { id: "mythril-ore", name: "Mythril Ore", kind: "ore" },
    { id: "orichalcum-ore", name: "Orichalcum Ore", kind: "ore" },
    { id: "mythril-bar", name: "Mythril Bar", kind: "bar" },
    { id: "orichalcum-bar", name: "Orichalcum Bar", kind: "bar" },
  ],
  "adamantite-titanium": [
    { id: "adamantite-ore", name: "Adamantite Ore", kind: "ore" },
    { id: "titanium-ore", name: "Titanium Ore", kind: "ore" },
    { id: "adamantite-bar", name: "Adamantite Bar", kind: "bar" },
    { id: "titanium-bar", name: "Titanium Bar", kind: "bar" },
  ],
  chlorophyte: [
    { id: "chlorophyte-ore", name: "Chlorophyte Ore", kind: "ore" },
    { id: "chlorophyte-bar", name: "Chlorophyte Bar", kind: "bar" },
  ],
  luminite: [
    { id: "luminite", name: "Luminite", kind: "ore" },
    { id: "luminite-bar", name: "Luminite Bar", kind: "bar" },
  ],
};

export const ORE_STEPS: OreStep[] = [
  {
    id: "copper-tin",
    order: 1,
    phase: "Pre-Hardmode",
    name: "Copper or Tin",
    found: "Surface and underground caves. A world has either Copper or Tin.",
    bars: "3 ore smelts into 1 bar at a Furnace.",
    pick: "Any pickaxe, including the one you start with.",
    makes: [
      "Copper or Tin armor, bow, hammer, axe, and swords",
      "Copper or Tin Pickaxe, both at 35% pick power",
    ],
    next: "Iron or Lead ore. This pick also mines Silver, Tungsten, Gold, and Platinum. It cannot mine Meteorite.",
  },
  {
    id: "iron-lead",
    order: 2,
    phase: "Pre-Hardmode",
    name: "Iron or Lead",
    found: "Underground. A world has either Iron or Lead.",
    bars: "3 ore smelts into 1 bar at a Furnace.",
    pick: "A Copper or Tin pickaxe.",
    makes: [
      "Iron or Lead Anvil, from 5 bars. Later tools are crafted there",
      "Iron or Lead armor, bow, and chain",
      "Iron Pickaxe (40%) or Lead Pickaxe (43%)",
    ],
    next: "Silver or Tungsten ore.",
  },
  {
    id: "silver-tungsten",
    order: 3,
    phase: "Pre-Hardmode",
    name: "Silver or Tungsten",
    found: "Underground and in the Caverns. A world has either Silver or Tungsten.",
    bars: "3 ore smelts into 1 bar at a Furnace.",
    pick: "An Iron or Lead pickaxe.",
    makes: [
      "Silver or Tungsten armor, bow, and swords",
      "Silver Pickaxe (45%) or Tungsten Pickaxe (50%)",
    ],
    next: "Gold or Platinum ore. On a Tungsten world, the Tungsten Pickaxe can also mine Meteorite. A Silver Pickaxe cannot.",
  },
  {
    id: "gold-platinum",
    order: 4,
    phase: "Pre-Hardmode",
    name: "Gold or Platinum",
    found: "The Caverns. A world has either Gold or Platinum.",
    bars: "3 ore smelts into 1 bar at a Furnace.",
    pick: "A Silver or Tungsten pickaxe.",
    makes: [
      "Gold or Platinum armor, crown, bow, and swords",
      "Gold Pickaxe (55%) or Platinum Pickaxe (59%)",
    ],
    next: "Underground Demonite or Crimtane, and Obsidian. The Reaver Shark, fished in the Ocean, matches a Platinum Pickaxe at 59% and still cannot mine Hellstone.",
  },
  {
    id: "meteorite",
    order: 5,
    phase: "Pre-Hardmode",
    name: "Meteorite",
    found: "A meteor lands after a Shadow Orb or a Crimson Heart is broken. The ore is in the crater.",
    bars: "3 Meteorite smelts into 1 bar at a Furnace.",
    pick: "50% pick power: a Tungsten, Gold, or Platinum pickaxe. A Silver pickaxe is 45% and will not break it.",
    makes: [
      "Meteor armor and the Space Gun",
      "Meteor Hamaxe and Star Cannon",
    ],
    next: "No new ore. Meteorite has no pickaxe. Hellstone still needs an evil pickaxe.",
  },
  {
    id: "demonite-crimtane",
    order: 6,
    phase: "Pre-Hardmode",
    name: "Demonite or Crimtane",
    found: "Corruption chasms or Crimson caves, and drops from the Eye of Cthulhu, the Eater of Worlds, and the Brain of Cthulhu. A world has one evil.",
    bars: "3 ore smelts into 1 bar at a Furnace. Underground ore needs 55% pick power. Ore above the surface can be mined sooner.",
    pick: "A Gold or Platinum pickaxe for underground ore. Boss drops skip the mining.",
    makes: [
      "Nightmare Pickaxe (65%): 12 Demonite Bars and 6 Shadow Scales",
      "Deathbringer Pickaxe (70%): 12 Crimtane Bars and 6 Tissue Samples",
      "Evil armor, the Lights Bane or Blood Butcherer, and the Demon Bow or Tendon Bow",
    ],
    next: "Hellstone. Shadow Scales come from the Eater of Worlds. Tissue Samples come from the Brain of Cthulhu and its Creepers.",
  },
  {
    id: "hellstone",
    order: 7,
    phase: "Pre-Hardmode",
    name: "Hellstone",
    found: "The Underworld, sitting in the ash.",
    bars: "3 Hellstone and 1 Obsidian smelt into 1 bar at a Hellforge. Obsidian forms where water hits lava and needs a Gold or Platinum pickaxe.",
    pick: "65% pick power: a Nightmare or Deathbringer pickaxe.",
    makes: [
      "Molten Pickaxe (100%), Molten Hamaxe, and Molten armor",
      "Fiery Greatsword and Imp Staff",
    ],
    next: "After the Wall of Flesh, Cobalt or Palladium. The Molten Pickaxe is the first tool that can mine them. Break altars with the Pwnhammer.",
  },
  {
    id: "cobalt-palladium",
    order: 8,
    phase: "Hardmode",
    name: "Cobalt or Palladium",
    found: "Hardmode, after Demon or Crimson Altars are smashed. A world has either Cobalt or Palladium.",
    bars: "Smelted into bars at a Furnace.",
    pick: "100% pick power: a Molten Pickaxe.",
    makes: [
      "Cobalt Pickaxe (110%) from 15 bars, or Palladium Pickaxe (130%) from 18 bars",
      "The matching drill, waraxe, and armor",
    ],
    next: "Mythril or Orichalcum ore.",
  },
  {
    id: "mythril-orichalcum",
    order: 9,
    phase: "Hardmode",
    name: "Mythril or Orichalcum",
    found: "Hardmode altar ore, deeper than Cobalt and Palladium. A world has either Mythril or Orichalcum.",
    bars: "Smelted into bars at a Furnace. Ten bars make a Mythril or Orichalcum Anvil, which later recipes require.",
    pick: "110% pick power: a Cobalt or Palladium pickaxe or drill.",
    makes: [
      "Mythril Pickaxe (150%) from 15 bars, or Orichalcum Pickaxe (165%) from 18 bars",
      "The matching drill, anvil, and armor",
    ],
    next: "Adamantite or Titanium ore.",
  },
  {
    id: "adamantite-titanium",
    order: 10,
    phase: "Hardmode",
    name: "Adamantite or Titanium",
    found: "The deepest hardmode altar ore. A world has either Adamantite or Titanium.",
    bars: "Smelted into bars at a Furnace. The Adamantite or Titanium Forge handles Hellstone bars from here on.",
    pick: "150% pick power: a Mythril or Orichalcum pickaxe or drill.",
    makes: [
      "Adamantite Pickaxe (180%) or Titanium Pickaxe (190%)",
      "The matching forge, drill, and armor",
    ],
    next: "These picks stop at 190%. Chlorophyte needs a Pickaxe Axe or a Drax at 200%, crafted after a mechanical boss.",
  },
  {
    id: "chlorophyte",
    order: 11,
    phase: "Hardmode",
    name: "Chlorophyte",
    found: "Grows on mud in the Underground Jungle during Hardmode. More appears after the mechanical bosses.",
    bars: "Smelted into bars at an Adamantite Forge or a Titanium Forge.",
    pick: "200% pick power: a Pickaxe Axe, a Drax, or another 200% tool. An Adamantite or Titanium pickaxe is not enough.",
    makes: [
      "Chlorophyte Pickaxe and Drill, both 200%. The pickaxe reaches one tile farther",
      "Chlorophyte armor and the Chlorophyte Shotbow",
      "Shroomite bars with Glowing Mushrooms, and Spectre bars with Ectoplasm",
    ],
    next: "The Golem drops a Picksaw (210%), which mines Lihzahrd Brick. The Moon Lord then drops Luminite.",
  },
  {
    id: "luminite",
    order: 12,
    phase: "Hardmode",
    name: "Luminite",
    found: "Dropped by the Moon Lord. It does not grow as ore.",
    bars: "4 Luminite crafts into 1 bar at an Ancient Manipulator, dropped by the Lunatic Cultist.",
    pick: "There is no vein to mine.",
    makes: [
      "Solar, Vortex, Nebula, and Stardust armor",
      "The four Luminite pickaxes, at 225% power",
    ],
    next: "Lihzahrd Brick in the Jungle Temple. A Luminite pickaxe mines it, and so does the Picksaw from the Golem.",
  },
];
