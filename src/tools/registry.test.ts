import { describe, expect, it } from "vitest";
import { filterTools, isToolVisible, toolById } from "./registry";

describe("tool registry", () => {
  it("lists the tools in menu order", () => {
    expect(filterTools("", "All").map((tool) => tool.id)).toEqual([
      "fishing",
      "housing",
      "hooks",
      "fishing-rods",
      "pickaxes",
      "axes",
      "hammers",
      "angler-quests",
      "bosses",
      "consumables",
      "ores",
      "potions",
      "dps",
      "red-falcon",
    ]);
  });

  it("filters by words and category", () => {
    expect(filterTools("zzz", "All")).toEqual([]);
    expect(filterTools("hook", "Automation")[0]?.id).toBe("fishing");
    expect(filterTools("", "Building")).toEqual([]);
  });

  it("hides the DPS calculator until super secret settings are on", () => {
    const dps = toolById("dps");
    const fishing = toolById("fishing");
    expect(dps?.requiresSecrets).toBe(true);
    expect(dps && isToolVisible(dps, false)).toBe(false);
    expect(dps && isToolVisible(dps, true)).toBe(true);
    expect(fishing && isToolVisible(fishing, false)).toBe(true);
  });
});
