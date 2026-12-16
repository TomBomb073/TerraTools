export const CHEAT = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "KeyJ",
  "KeyK",
] as const;

export function pushCheat(buffer: string[], key: string): boolean {
  buffer.push(key);
  while (buffer.length > CHEAT.length) buffer.shift();
  return buffer.length === CHEAT.length && CHEAT.every((step, index) => buffer[index] === step);
}
