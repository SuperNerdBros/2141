import { ORIENTATION_SEQUENCE } from './constants';
import type { StageOrientation } from './types';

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
  return (((clockEntropy ^ stageSalt) >>> 0) % 899999) + 100000;
}

export function getDailyDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDailySeedForDate(dateKey: string): number {
  let hash = 2166136261;
  for (let index = 0; index < dateKey.length; index++) {
    hash ^= dateKey.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const mixed = Math.imul(hash ^ (hash >>> 15), 2246822519);
  const finalized = (mixed ^ (mixed >>> 13)) >>> 0;
  return (finalized % 899999) + 100000;
}

export function deriveDailyStageSeed(dailyBaseSeed: number, stageNumber: number): number {
  const mixed = Math.imul(dailyBaseSeed ^ Math.imul(stageNumber + 7, 2654435761), 2246822519);
  return (((mixed ^ (mixed >>> 16)) >>> 0) % 899999) + 100000;
}

export function resolveDailyStartOrientation(dailyBaseSeed: number): StageOrientation {
  const orientationIndex = dailyBaseSeed % ORIENTATION_SEQUENCE.length;
  return ORIENTATION_SEQUENCE[orientationIndex];
}
