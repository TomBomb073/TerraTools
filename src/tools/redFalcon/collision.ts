export const TILE = 16;
export const PLATFORM_TOP = 6;
export const PLATFORM_THICK = 4;

/** The y where feet should rest. Platforms use the drawn plank, not the whole tile. */
export function supportTop(tile: string, row: number): number | null {
  if (tile === "#" || tile === "~") return row * TILE;
  if (tile === "-") return row * TILE + PLATFORM_TOP;
  return null;
}

export function overlapsPlatform(tile: string, y: number): boolean {
  if (tile === "#" || tile === "~") return true;
  if (tile !== "-") return false;
  const local = y - Math.floor(y / TILE) * TILE;
  return local >= PLATFORM_TOP && local < PLATFORM_TOP + PLATFORM_THICK;
}
