export type WeaponId = "B" | "S" | "F" | "L";
export type StageId = "surface" | "cave" | "underworld" | "slime" | "wall";
export type MusicId = "surface" | "cave" | "under" | "boss" | "none";

export interface Spawn {
  kind: string;
  col: number;
  row: number;
}

export interface Pickup {
  weapon: Exclude<WeaponId, "B">;
  col: number;
  row: number;
}

export interface Level {
  id: StageId;
  title: string;
  music: MusicId;
  rows: string[];
  spawns: Spawn[];
  pickups: Pickup[];
  chase: boolean;
}

export const BODY: Record<string, { h: number; hp: number; score: number; fly?: boolean }> = {
  slime: { h: 16, hp: 2, score: 100 },
  zombie: { h: 16, hp: 3, score: 150 },
  eye: { h: 16, hp: 2, score: 100, fly: true },
  bat: { h: 16, hp: 2, score: 100, fly: true },
  skeleton: { h: 16, hp: 3, score: 200 },
  demon: { h: 16, hp: 4, score: 250, fly: true },
  imp: { h: 16, hp: 3, score: 200 },
  lavaslime: { h: 16, hp: 3, score: 150 },
  giant: { h: 32, hp: 18, score: 1000 },
  hungry: { h: 16, hp: 2, score: 150, fly: true },
};

const ORDER: StageId[] = ["surface", "cave", "underworld", "slime", "wall"];

export function nextStage(id: StageId): StageId | null {
  const index = ORDER.indexOf(id);
  return index >= 0 && index < ORDER.length - 1 ? ORDER[index + 1] : null;
}

/** Movement scale. Surface is the slowest, and each later stage is a little faster. */
export function stagePace(id: StageId): number {
  const index = Math.max(0, ORDER.indexOf(id));
  return 0.62 + index * 0.1;
}

function blank(width: number): string[] {
  return Array.from({ length: 14 }, () => ".".repeat(width));
}

function ground(rows: string[]) {
  const width = rows[0].length;
  for (let row = 11; row < 14; row++) rows[row] = "#".repeat(width);
}

function stamp(rows: string[], row: number, col: number, text: string) {
  rows[row] = rows[row].slice(0, col) + text + rows[row].slice(col + text.length);
}

function surface(): Level {
  const rows = blank(48);
  ground(rows);
  stamp(rows, 9, 8, "----");
  stamp(rows, 8, 22, "----");
  stamp(rows, 9, 34, "---");
  stamp(rows, 10, 43, "D");
  stamp(rows, 11, 16, "~~~");
  stamp(rows, 12, 16, "~~~");
  stamp(rows, 13, 16, "~~~");
  return {
    id: "surface",
    title: "SURFACE",
    music: "surface",
    rows,
    chase: false,
    spawns: [
      { kind: "slime", col: 10, row: 10 },
      { kind: "slime", col: 26, row: 10 },
      { kind: "zombie", col: 32, row: 10 },
      { kind: "eye", col: 18, row: 4 },
      { kind: "eye", col: 38, row: 3 },
    ],
    pickups: [{ weapon: "S", col: 23, row: 8 }],
  };
}

function cave(): Level {
  const rows = blank(44);
  ground(rows);
  rows[0] = "#".repeat(44);
  rows[1] = "#".repeat(44);
  stamp(rows, 8, 6, "----");
  stamp(rows, 9, 18, "---");
  stamp(rows, 8, 28, "----");
  stamp(rows, 10, 39, "D");
  stamp(rows, 11, 14, "~~");
  stamp(rows, 12, 14, "~~");
  stamp(rows, 13, 14, "~~");
  return {
    id: "cave",
    title: "CAVE",
    music: "cave",
    rows,
    chase: false,
    spawns: [
      { kind: "bat", col: 10, row: 4 },
      { kind: "bat", col: 24, row: 5 },
      { kind: "skeleton", col: 20, row: 10 },
      { kind: "skeleton", col: 33, row: 10 },
    ],
    pickups: [{ weapon: "F", col: 29, row: 8 }],
  };
}

function underworld(): Level {
  const rows = blank(40);
  ground(rows);
  stamp(rows, 8, 8, "----");
  stamp(rows, 9, 20, "---");
  stamp(rows, 8, 30, "----");
  stamp(rows, 10, 36, "D");
  stamp(rows, 11, 12, "~~~");
  stamp(rows, 12, 12, "~~~");
  stamp(rows, 13, 12, "~~~");
  stamp(rows, 11, 24, "~~");
  stamp(rows, 12, 24, "~~");
  stamp(rows, 13, 24, "~~");
  return {
    id: "underworld",
    title: "UNDERWORLD",
    music: "under",
    rows,
    chase: false,
    spawns: [
      { kind: "lavaslime", col: 8, row: 10 },
      { kind: "imp", col: 18, row: 10 },
      { kind: "demon", col: 16, row: 4 },
      { kind: "demon", col: 28, row: 3 },
      { kind: "lavaslime", col: 32, row: 10 },
    ],
    pickups: [{ weapon: "L", col: 21, row: 9 }],
  };
}

function slime(): Level {
  const rows = blank(16);
  ground(rows);
  for (let row = 0; row < 11; row++) {
    stamp(rows, row, 0, "#");
    stamp(rows, row, 15, "#");
  }
  return {
    id: "slime",
    title: "GIANT BLUE SLIME",
    music: "boss",
    rows,
    chase: false,
    spawns: [{ kind: "giant", col: 7, row: 9 }],
    pickups: [],
  };
}

function wall(): Level {
  const rows = blank(80);
  ground(rows);
  for (const col of [18, 36, 54]) {
    stamp(rows, 11, col, "~~~");
    stamp(rows, 12, col, "~~~");
    stamp(rows, 13, col, "~~~");
  }
  stamp(rows, 8, 22, "----");
  stamp(rows, 8, 42, "----");
  stamp(rows, 9, 62, "---");
  return {
    id: "wall",
    title: "THE WALL",
    music: "boss",
    rows,
    chase: true,
    spawns: [
      { kind: "lavaslime", col: 10, row: 10 },
      { kind: "imp", col: 28, row: 10 },
      { kind: "lavaslime", col: 48, row: 10 },
    ],
    pickups: [],
  };
}

export const LEVELS: Level[] = [surface(), cave(), underworld(), slime(), wall()];

export function levelById(id: StageId): Level {
  return LEVELS.find((level) => level.id === id) ?? LEVELS[0];
}
