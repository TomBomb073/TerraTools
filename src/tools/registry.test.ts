import { describe, expect, it } from "vitest";
import { filterTools } from "./registry";

describe("tool registry", () => {
  it("lists the tools in menu order", () => {
    expect(filterTools("", "All").map((tool) => tool.id)).toEqual([
      "fishing",
      "housing",
      "hooks",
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
});
