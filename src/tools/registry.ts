import type { ToolCategory, ToolDefinition } from "./types";

export const tools: ToolDefinition[] = [
  {
    id: "fishing",
    name: "Auto Fish",
    description: "Watch a stretch of water, follow the hook, and reel when it dips.",
    icon: "🎣",
    route: "/tools/fishing",
    category: "Automation",
  },
  {
    id: "housing",
    name: "NPC Housing",
    description: "Drag town NPCs into biome houses and see who is happy.",
    icon: "🏠",
    route: "/tools/housing",
    category: "Reference",
  },
  {
    id: "hooks",
    name: "Hook Stats",
    description: "Search and sort grappling hooks by reach, speed, rarity, and progression.",
    icon: "🪝",
    route: "/tools/hooks",
    category: "Reference",
  },
  {
    id: "fishing-rods",
    name: "Fishing Rods",
    description: "Search and sort fishing rods by fishing power, rarity, source, and progression.",
    icon: "🎣",
    route: "/tools/rods",
    category: "Reference",
  },
  {
    id: "angler-quests",
    name: "Fishing Quest Progression",
    description: "See Angler quest milestones, guaranteed rewards, random unlocks, and how odds change as you progress.",
    icon: "🐟",
    route: "/tools/angler-quests",
    category: "Reference",
  },
  {
    id: "consumables",
    name: "Consumables",
    description: "Track Life Crystals, mana, and the other permanent boosts for each character.",
    icon: "♥",
    route: "/tools/consumables",
    category: "Tracker",
  },
  {
    id: "ores",
    name: "Ore Progression",
    description: "Follow the ore ladder and see what each tier crafts and unlocks.",
    icon: "⛏️",
    route: "/tools/ores",
    category: "Tracker",
  },
  {
    id: "potions",
    name: "Potion Crafter",
    description: "Browse potion recipes, batch a brew, and see the ingredients you still need.",
    icon: "🧪",
    route: "/tools/potions",
    category: "Tracker",
  },
  {
    id: "dps",
    name: "DPS Calculator",
    description: "Estimate real hit damage, attack rate, and time to kill.",
    icon: "⚔",
    route: "/tools/dps",
    category: "Calculator / Combat",
    requiresSecrets: true,
  },
  {
    id: "red-falcon",
    name: "Red Falcon: Crimson Commandos",
    description: "???",
    icon: "floppy",
    route: "/tools/red-falcon",
    category: "Secret",
  },
];

export const categories: Array<"All" | ToolCategory> = ["All", "Automation", "Reference", "Tracker", "Calculator / Combat", "Secret"];

export function isToolVisible(tool: ToolDefinition, secretsEnabled: boolean): boolean {
  if (secretsEnabled) return true;
  return tool.category !== "Secret" && !tool.requiresSecrets;
}

export function filterTools(query: string, category: string): ToolDefinition[] {
  const text = query.trim().toLowerCase();
  return tools.filter((tool) => {
    if (category !== "All" && tool.category !== category) return false;
    if (!text) return true;
    const haystack = `${tool.name} ${tool.description} ${tool.category}`.toLowerCase();
    return haystack.includes(text);
  });
}

export function toolById(id: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.id === id);
}
