export type StageId = "pre-hardmode" | "hardmode" | "post-plantera" | "endgame";

export type BossKind = "main" | "optional" | "world-evil" | "event" | "seed";

export type BossFilter = "all" | StageId | "event" | "optional";

export interface LootDrop {
  id: string;
  name: string;
  chance: string;
  tag?: "Expert+" | "Master";
  note?: string;
  key?: boolean;
}

export interface BossSummon {
  id: string;
  name: string;
  detail: string;
  /** Item sprite in public/assets/bosses/summons. */
  sprite?: string;
  /** Boss sprites, used when the summon is a group of bosses rather than an item. */
  bossSprites?: string[];
}

export interface BossDefinition {
  id: string;
  name: string;
  aliases: string[];
  stage: StageId;
  kind: BossKind;
  world?: "corruption" | "crimson" | "special-seed";
  summary: string;
  description: string;
  summons: BossSummon[];
  naturalSpawn: string;
  unlocks: string[];
  loot: LootDrop[];
}

export interface PathCell {
  label?: string;
  ids: string[];
}

export interface PathLane {
  label: string;
  tone: "main" | "optional" | "event" | "seed";
  cells: PathCell[];
}

export interface StagePath {
  id: StageId;
  title: string;
  note: string;
  lanes: PathLane[];
}
