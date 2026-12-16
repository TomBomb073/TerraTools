import { biomeById, biomeOpinion, neighborOpinion, npcById, type Npc, type Opinion } from "./data";

const LOVE = 0.88;
const LIKE = 0.94;
const DISLIKE = 1.06;
const HATE = 1.12;
const SOLITUDE = 0.95;
const CROWD = 1.05;
const FLOOR = 0.75;
const CAP = 1.5;

const WEIGHT: Record<Opinion, number> = { love: LOVE, like: LIKE, dislike: DISLIKE, hate: HATE };
const WORD: Record<Opinion, string> = {
  love: "Loves",
  like: "Likes",
  dislike: "Dislikes",
  hate: "Hates",
};

export interface Factor {
  label: string;
  multiplier: number;
}

export interface Happiness {
  percent: number;
  mood: string;
  factors: Factor[];
}

export interface TownPulse {
  housed: number;
  happyPercent: number;
  upsetPercent: number;
  happiestName: string;
  happiestPrice: number;
  angriestName: string;
  angriestPrice: number;
}

export function moodFor(percent: number): string {
  if (percent <= 82) return "Joyful";
  if (percent <= 100) return "Happy";
  if (percent <= 110) return "Content";
  return "Unhappy";
}

export function scoreResident(
  npcId: string,
  biomeId: string,
  neighborIds: string[],
  farIds: string[] = [],
): Happiness {
  const npc = npcById[npcId];
  const neighbors = neighborIds.filter((id) => id !== npcId).map((id) => npcById[id]);
  const far = farIds.filter((id) => id !== npcId);
  if (npc.princess) return scorePrincess(neighbors, far);
  return scoreNormal(npc, biomeId, neighbors, far);
}

export function townPulse(assignments: Record<string, string | null>): TownPulse | null {
  const scored: Array<[string, number]> = [];
  for (const [npcId, biomeId] of Object.entries(assignments)) {
    if (!biomeId) continue;
    const others = Object.entries(assignments)
      .filter(([other, placed]) => placed === biomeId && other !== npcId)
      .map(([other]) => other);
    scored.push([npcById[npcId].name, scoreResident(npcId, biomeId, others).percent]);
  }
  if (scored.length === 0) return null;
  const housed = scored.length;
  const happy = scored.filter(([, price]) => price <= 100).length;
  const upset = scored.filter(([, price]) => price > 110).length;
  const happiest = [...scored].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0];
  const angriest = [...scored].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return {
    housed,
    happyPercent: Math.round((100 * happy) / housed),
    upsetPercent: Math.round((100 * upset) / housed),
    happiestName: happiest[0],
    happiestPrice: happiest[1],
    angriestName: angriest[0],
    angriestPrice: angriest[1],
  };
}

export function pylonForSale(biomeId: string, housed: Record<string, string>): boolean {
  const residents = Object.entries(housed)
    .filter(([, biome]) => biome === biomeId)
    .map(([npcId]) => npcId);
  if (residents.length < 2) return false;
  return residents.some((npcId) => {
    if (!npcById[npcId].sellsPylon) return false;
    const others = residents.filter((item) => item !== npcId);
    return scoreResident(npcId, biomeId, others).percent <= 90;
  });
}

function scorePrincess(neighbors: Npc[], far: string[]): Happiness {
  if (neighbors.length < 2 && far.length < 2) {
    return { percent: 150, mood: moodFor(150), factors: [{ label: "Too few people nearby", multiplier: CAP }] };
  }
  const loved = [...neighbors].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 3);
  return finish(loved.map((item) => ({ label: `Loves ${item.name}`, multiplier: LOVE })));
}

function scoreNormal(npc: Npc, biomeId: string, neighbors: Npc[], far: string[]): Happiness {
  const factors: Factor[] = [];
  const extras = Math.max(0, neighbors.length - 3);
  if (neighbors.length <= 2 && far.length <= 3) factors.push({ label: "Solitude", multiplier: SOLITUDE });
  for (let nth = 0; nth < extras; nth += 1) {
    factors.push({ label: `Crowded (${ordinal(nth + 4)} neighbor)`, multiplier: CROWD });
  }
  const biomeFeel = biomeOpinion(npc, biomeId);
  if (biomeFeel) {
    factors.push({
      label: `${WORD[biomeFeel]} the ${biomeById[biomeId].name}`,
      multiplier: WEIGHT[biomeFeel],
    });
  }
  for (const other of neighbors) {
    const feel = neighborOpinion(npc, other.id);
    if (feel) factors.push({ label: `${WORD[feel]} ${other.name}`, multiplier: WEIGHT[feel] });
  }
  return finish(factors);
}

function finish(factors: Factor[]): Happiness {
  const value = Math.min(CAP, Math.max(FLOOR, factors.reduce((total, factor) => total * factor.multiplier, 1)));
  const percent = Math.min(150, Math.max(75, Math.round(value * 100)));
  return { percent, mood: moodFor(percent), factors };
}

function ordinal(number: number): string {
  const suffix =
    number % 100 >= 10 && number % 100 <= 20 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[number % 10] ?? "th";
  return `${number}${suffix}`;
}
