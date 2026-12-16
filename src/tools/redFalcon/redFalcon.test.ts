import { describe, expect, it } from "vitest";
import { pushCheat } from "./cheat";
import { overlapsPlatform, PLATFORM_TOP, supportTop, TILE } from "./collision";
import { BODY, LEVELS, stagePace } from "./levels";
import { ART } from "./sprites";

describe("red falcon", () => {
  it("accepts the terratools cheat and ignores a broken one", () => {
    const buffer: string[] = [];
    let matched = false;
    for (const key of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyJ", "KeyK"]) {
      matched = pushCheat(buffer, key);
    }
    expect(matched).toBe(true);
    const broken: string[] = [];
    for (const key of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowLeft", "KeyJ"]) pushCheat(broken, key);
    expect(broken.join(",")).not.toBe(["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyJ", "KeyK"].join(","));
  });

  it("keeps every stage walkable and grounded spawns on solid tiles", () => {
    expect(LEVELS.map((level) => level.id)).toEqual(["surface", "cave", "underworld", "slime", "wall"]);
    const pace = LEVELS.map((level) => stagePace(level.id));
    expect(pace[0]).toBeLessThan(1);
    expect(pace[pace.length - 1]).toBeGreaterThan(pace[0]);
    for (let index = 1; index < pace.length; index++) expect(pace[index]).toBeGreaterThan(pace[index - 1]);
    for (const level of LEVELS) {
      expect(level.rows).toHaveLength(14);
      const width = level.rows[0].length;
      for (const row of level.rows) expect(row).toHaveLength(width);
      if (level.chase || level.id === "slime") expect(level.rows.some((row) => row.includes("D"))).toBe(false);
      else expect(level.rows.some((row) => row.includes("D"))).toBe(true);
      for (const spawn of level.spawns) {
        const spec = BODY[spawn.kind];
        expect(spec).toBeTruthy();
        expect(spawn.col).toBeGreaterThanOrEqual(0);
        expect(spawn.col).toBeLessThan(width);
        if (spec.fly) continue;
        const foot = spawn.row * 16 + spec.h;
        const tile = level.rows[Math.floor(foot / 16)]?.[spawn.col];
        expect(tile === "#" || tile === "~" || tile === "-").toBe(true);
      }
    }
  });

  it("rests feet on the drawn platform, on every stage", () => {
    let platforms = 0;
    for (const level of LEVELS) {
      level.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const tile = row[x];
          if (tile === "#") expect(supportTop(tile, y)).toBe(y * TILE);
          if (tile !== "-") continue;
          platforms++;
          const surface = supportTop(tile, y);
          const top = y * TILE + PLATFORM_TOP;
          expect(surface).toBe(top);
          expect(overlapsPlatform(tile, top)).toBe(true);
          expect(overlapsPlatform(tile, top - 1)).toBe(false);
          expect(overlapsPlatform(tile, y * TILE + 2)).toBe(false);
        }
      });
    }
    expect(platforms).toBeGreaterThan(0);
  });

  it("uses even sprite rows", () => {
    for (const frames of Object.values(ART)) {
      for (const frame of frames) {
        const width = frame[0].length;
        expect(frame.every((row) => row.length === width)).toBe(true);
      }
    }
  });
});
