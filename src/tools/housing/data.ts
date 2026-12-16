import raw from "../../data/npcs.json";

export interface Biome {
  id: string;
  name: string;
  color: string;
}

export interface Npc {
  id: string;
  name: string;
  spawn: string;
  color: string;
  sellsPylon: boolean;
  princess: boolean;
  lovedBiomes: string[];
  likedBiomes: string[];
  dislikedBiomes: string[];
  hatedBiomes: string[];
  lovedNpcs: string[];
  likedNpcs: string[];
  dislikedNpcs: string[];
  hatedNpcs: string[];
}

export const biomes: Biome[] = raw.biomes;
export const npcs: Npc[] = raw.npcs;
export const npcById: Record<string, Npc> = Object.fromEntries(npcs.map((npc) => [npc.id, npc]));
export const biomeById: Record<string, Biome> = Object.fromEntries(biomes.map((biome) => [biome.id, biome]));

export type Opinion = "love" | "like" | "dislike" | "hate";

export function biomeOpinion(npc: Npc, biomeId: string): Opinion | null {
  if (npc.lovedBiomes.includes(biomeId)) return "love";
  if (npc.likedBiomes.includes(biomeId)) return "like";
  if (npc.dislikedBiomes.includes(biomeId)) return "dislike";
  if (npc.hatedBiomes.includes(biomeId)) return "hate";
  return null;
}

export function neighborOpinion(npc: Npc, otherId: string): Opinion | null {
  if (npc.lovedNpcs.includes(otherId)) return "love";
  if (npc.likedNpcs.includes(otherId)) return "like";
  if (npc.dislikedNpcs.includes(otherId)) return "dislike";
  if (npc.hatedNpcs.includes(otherId)) return "hate";
  if (otherId === "princess") return "like";
  return null;
}
