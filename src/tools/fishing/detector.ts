import type { Detection } from "./logic";

/**
 * The bobber is a small, solid sprite. Water glare and sunset pixels can share
 * its color, so a match has to be compact and about the size of the sprite.
 * Confidence is how close the color is, how filled the box is, and how close
 * the size is to a real bobber. While one is already tracked, a far blob is
 * ignored so a dip can still count as the bobber leaving.
 */
export function locateBobber(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  target: [number, number, number],
  tolerance: number,
  previous?: [number, number] | null,
): Detection | null {
  if (width === 0 || height === 0) return null;
  const count = width * height;
  const raw = new Uint8Array(count);
  const distance = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    const gap = Math.max(
      Math.abs(pixels[offset] - target[0]),
      Math.abs(pixels[offset + 1] - target[1]),
      Math.abs(pixels[offset + 2] - target[2]),
    );
    if (gap <= tolerance) {
      raw[i] = 1;
      distance[i] = gap;
    }
  }

  const mask = closeMask(raw, width, height);
  const seen = new Uint8Array(count);
  const near = Math.max(80, 0.3 * Math.max(width, height));
  const nearSq = near * near;
  let best: Detection | null = null;

  for (let start = 0; start < count; start += 1) {
    if (!mask[start] || seen[start]) continue;
    const stack = [start];
    seen[start] = 1;
    let area = 0;
    let rawCount = 0;
    let colorSum = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    while (stack.length) {
      const index = stack.pop() as number;
      const x = index % width;
      const y = Math.floor(index / width);
      area += 1;
      sumX += x;
      sumY += y;
      if (raw[index]) {
        rawCount += 1;
        colorSum += distance[index];
      }
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      for (const next of [index - 1, index + 1, index - width, index + width]) {
        if (next < 0 || next >= count || seen[next] || !mask[next]) continue;
        if (next === index - 1 && x === 0) continue;
        if (next === index + 1 && x === width - 1) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
    if (rawCount < 6 || rawCount > 2500) continue;
    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    const compactness = area / (boxW * boxH);
    const longest = Math.max(boxW, boxH);
    const shortest = Math.min(boxW, boxH);
    if (compactness < 0.22 || longest > shortest * 4.5) continue;

    const colorScore = tolerance <= 0 ? 1 : 1 - colorSum / rawCount / tolerance;
    const confidence = scoreBlob(colorScore, compactness, rawCount);
    const found: Detection = {
      cx: sumX / area,
      cy: sumY / area,
      x: minX,
      y: minY,
      w: boxW,
      h: boxH,
      area: rawCount,
      confidence,
    };
    if (previous) {
      const distSq = (found.cx - previous[0]) ** 2 + (found.cy - previous[1]) ** 2;
      if (distSq > nearSq) continue;
    }
    if (!best || prefer(found, best, previous ?? null, nearSq)) best = found;
  }
  return best;
}

export function bobberOverlay(detection: Detection): { label: "bobber"; percent: string; above: boolean } {
  const percent = Math.round(Math.min(1, Math.max(0, detection.confidence)) * 100);
  return { label: "bobber", percent: `${percent}%`, above: detection.y >= 16 };
}

export function sampleColor(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  radius = 2,
): [number, number, number] | null {
  if (width === 0 || height === 0) return null;
  const cx = Math.min(Math.max(Math.trunc(x), 0), width - 1);
  const cy = Math.min(Math.max(Math.trunc(y), 0), height - 1);
  const red: number[] = [];
  const green: number[] = [];
  const blue: number[] = [];
  for (let py = Math.max(0, cy - radius); py < Math.min(height, cy + radius + 1); py += 1) {
    for (let px = Math.max(0, cx - radius); px < Math.min(width, cx + radius + 1); px += 1) {
      const offset = (py * width + px) * 4;
      red.push(pixels[offset]);
      green.push(pixels[offset + 1]);
      blue.push(pixels[offset + 2]);
    }
  }
  if (red.length === 0) return null;
  return [median(red), median(green), median(blue)];
}

function scoreBlob(colorScore: number, compactness: number, area: number): number {
  let size = 1;
  if (area < 24) size = area / 24;
  else if (area > 320) size = Math.max(0, 1 - (area - 320) / (2500 - 320));
  const score = colorScore * 0.6 + compactness * 0.25 + size * 0.15;
  return Math.min(1, Math.max(0, score));
}

function prefer(
  candidate: Detection,
  current: Detection,
  previous: [number, number] | null,
  nearSq: number,
): boolean {
  if (!previous) {
    if (candidate.confidence !== current.confidence) return candidate.confidence > current.confidence;
    return candidate.area > current.area;
  }
  const candidateDist = (candidate.cx - previous[0]) ** 2 + (candidate.cy - previous[1]) ** 2;
  const currentDist = (current.cx - previous[0]) ** 2 + (current.cy - previous[1]) ** 2;
  if (candidateDist > nearSq) return false;
  if (currentDist > nearSq) return true;
  if (candidate.confidence > current.confidence + 0.12) return true;
  if (current.confidence > candidate.confidence + 0.12) return false;
  return candidateDist < currentDist;
}

function closeMask(source: Uint8Array, width: number, height: number): Uint8Array {
  const dilated = new Uint8Array(source.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let on = 0;
      for (let ny = y - 1; ny <= y + 1 && !on; ny += 1) {
        if (ny < 0 || ny >= height) continue;
        for (let nx = x - 1; nx <= x + 1; nx += 1) {
          if (nx < 0 || nx >= width) continue;
          if (source[ny * width + nx]) {
            on = 1;
            break;
          }
        }
      }
      dilated[y * width + x] = on;
    }
  }
  const closed = new Uint8Array(source.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let on = 1;
      for (let ny = y - 1; ny <= y + 1 && on; ny += 1) {
        for (let nx = x - 1; nx <= x + 1; nx += 1) {
          if (ny < 0 || nx < 0 || ny >= height || nx >= width || !dilated[ny * width + nx]) {
            on = 0;
            break;
          }
        }
      }
      closed[y * width + x] = on;
    }
  }
  return closed;
}

function median(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[mid] : Math.round((ordered[mid - 1] + ordered[mid]) / 2);
}
