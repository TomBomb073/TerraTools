import { describe, expect, it } from "vitest";
import { WEAPON_LIST, weaponById } from "./data";

describe("weapon catalog", () => {
  it("keeps the hand-checked weapons and adds the rest of the game", () => {
    expect(WEAPON_LIST.length).toBeGreaterThan(500);
    expect(new Set(WEAPON_LIST.map((weapon) => weapon.id)).size).toBe(WEAPON_LIST.length);
    expect(weaponById("nights-edge")).toMatchObject({ damage: 40, useTime: 25 });
    expect(weaponById("copper-shortsword")?.note).toContain("does not autoswing");
    expect(weaponById("zenith")).toMatchObject({ damage: 190, crit: 14 });
    expect(weaponById("keybrand")?.crit).toBe(20);
    expect(weaponById("leather-whip")?.role).toBe("whip");
    expect(weaponById("musket")?.ammo).toBe("bullet");
  });
});
