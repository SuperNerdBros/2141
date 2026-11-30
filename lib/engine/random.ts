export interface SeededRandom {
  next: () => number;
  range: (min: number, max: number) => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
}

export function createSeededRandom(seed: number): SeededRandom {
  let state = seed >>> 0;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number) => min + (max - min) * next();

  const int = (min: number, max: number) => Math.floor(range(min, max + 1));

  const pick = <T>(items: readonly T[]): T => {
    const index = Math.floor(next() * items.length);
    return items[Math.min(index, items.length - 1)];
  };

  return { next, range, int, pick };
}

export function generateStageSeed(stageNumber: number): number {
  const clockEntropy = Date.now() & 0xffff;
  const stageSalt = Math.imul(stageNumber + 1, 2654435761);
  return ((clockEntropy ^ stageSalt) >>> 0) % 899999 + 100000;
}
