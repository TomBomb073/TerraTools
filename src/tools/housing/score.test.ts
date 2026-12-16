import { describe, expect, it } from "vitest";
import { npcById, npcs } from "./data";
import { moodFor, pylonForSale, scoreResident, townPulse } from "./score";

describe("happiness", () => {
  it("keeps the corrected preferences", () => {
    expect(npcById.guide.lovedNpcs).toEqual([]);
    expect(npcById.guide.likedNpcs).toEqual(["zoologist", "clothier"]);
    expect(npcById.angler.dislikedBiomes).toEqual(["desert"]);
    expect(npcById.party_girl.dislikedBiomes).toEqual(["ocean"]);
    expect(npcById.party_girl.lovedNpcs).toEqual(["wizard"]);
    expect(npcById.dryad.dislikedNpcs).toEqual(["angler", "zoologist"]);
    expect(npcById.merchant.lovedNpcs).toEqual([]);
    expect(npcById.merchant.likedNpcs).toEqual(["golfer", "nurse"]);
  });

  it("prices a guide alone in the forest at 84", () => {
    const result = scoreResident("guide", "forest", []);
    expect(result.percent).toBe(84);
    expect(result.mood).toBe("Happy");
    expect(result.factors.map((factor) => factor.label)).toEqual(expect.arrayContaining(["Solitude", "Loves the Forest"]));
  });

  it("charges more for a hated neighbor than for living alone", () => {
    const alone = scoreResident("guide", "forest", []);
    const withPainter = scoreResident("guide", "forest", ["painter"]);
    expect(withPainter.percent).toBeGreaterThan(alone.percent);
    expect(withPainter.factors.some((factor) => factor.label === "Hates Painter")).toBe(true);
  });

  it("floors a loved pair in their biome", () => {
    const result = scoreResident("steampunker", "desert", ["cyborg"]);
    expect(result.percent).toBe(75);
    expect(result.mood).toBe("Joyful");
  });

  it("counts a fifth neighbor as a crowd", () => {
    const result = scoreResident("guide", "forest", ["merchant", "nurse", "dye_trader", "wizard"]);
    expect(result.percent).toBe(92);
    expect(result.factors.some((factor) => factor.label.startsWith("Crowded"))).toBe(true);
    expect(result.factors.some((factor) => factor.label === "Solitude")).toBe(false);
  });

  it("drops solitude when the wider town is busy", () => {
    expect(scoreResident("guide", "forest", []).percent).toBe(84);
    const town = scoreResident("guide", "forest", [], ["a", "b", "c", "d"]);
    expect(town.percent).toBe(88);
    expect(town.factors.some((factor) => factor.label === "Solitude")).toBe(false);
  });

  it("treats the princess as a special case", () => {
    const company = scoreResident("princess", "hallow", ["guide", "nurse"]);
    expect(company.percent).toBe(77);
    expect(company.mood).toBe("Joyful");
    const alone = scoreResident("princess", "forest", []);
    expect(alone.percent).toBe(150);
    expect(alone.mood).toBe("Unhappy");
  });

  it("likes the princess even without a listed opinion", () => {
    const result = scoreResident("guide", "forest", ["princess"]);
    expect(result.factors.some((factor) => factor.label === "Likes Princess")).toBe(true);
  });

  it("sells a pylon only from a happy pair", () => {
    expect(pylonForSale("forest", { guide: "forest" })).toBe(false);
    expect(pylonForSale("desert", { steampunker: "desert", cyborg: "desert" })).toBe(true);
    expect(pylonForSale("forest", { steampunker: "desert", cyborg: "desert" })).toBe(false);
  });

  it("uses housed prices for the town pulse", () => {
    const pulse = townPulse({ guide: "forest" });
    expect(pulse?.happyPercent).toBe(100);
    expect(pulse?.upsetPercent).toBe(0);
    expect(pulse?.happiestName).toBe("Guide");
    expect(pulse?.happiestPrice).toBe(84);
    expect(townPulse({ guide: null })).toBeNull();
    expect(npcs.length).toBe(26);
  });

  it("keeps the mood bands", () => {
    expect(moodFor(82)).toBe("Joyful");
    expect(moodFor(100)).toBe("Happy");
    expect(moodFor(110)).toBe("Content");
    expect(moodFor(111)).toBe("Unhappy");
  });
});
