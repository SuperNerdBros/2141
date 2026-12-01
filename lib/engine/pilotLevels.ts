import type { ShipId } from './types';

/**
 * Pilot levels, one per ship (like the zombie game's per-survivor levels).
 * Every XP earned in a real run banks into the ship being flown; levels persist between runs
 * and pay out small, always-on perks plus an in-run boon at the moment of levelling up.
 */

export interface PilotLevel {
  level: number;
  /** XP earned toward the next level. */
  xp: number;
}

export type PilotLevelBook = Partial<Record<ShipId, PilotLevel>>;

export const MAX_PILOT_LEVEL = 50;
const PILOT_LEVELS_STORAGE_KEY = 'game_2141_pilot_levels';

/** XP needed to go from level-1 to `targetLevel`. Same 1.5 curve as the zombie game, scaled for 2141's point values. */
export function xpRequiredForLevel(targetLevel: number): number {
  if (targetLevel <= 1) {
    return 0;
  }
  return Math.round(2000 * targetLevel ** 1.5);
}

export function xpBarFraction(pilot: PilotLevel): number {
  if (pilot.level >= MAX_PILOT_LEVEL) {
    return 1;
  }
  return Math.max(0, Math.min(1, pilot.xp / xpRequiredForLevel(pilot.level + 1)));
}

export function addPilotXp(pilot: PilotLevel, gainedXp: number): { pilot: PilotLevel; levelsGained: number } {
  if (gainedXp <= 0 || pilot.level >= MAX_PILOT_LEVEL) {
    return { pilot, levelsGained: 0 };
  }
  let level = pilot.level;
  let xp = pilot.xp + gainedXp;
  while (level < MAX_PILOT_LEVEL && xp >= xpRequiredForLevel(level + 1)) {
    xp -= xpRequiredForLevel(level + 1);
    level += 1;
  }
  if (level >= MAX_PILOT_LEVEL) {
    xp = 0;
  }
  return { pilot: { level, xp }, levelsGained: level - pilot.level };
}

// ---- Perks: what a level is worth ----

/** +1% top speed per level past 1, up to +25%. */
export function pilotSpeedMultiplier(level: number): number {
  return 1 + Math.min(0.25, (level - 1) * 0.01);
}

/** Launch with a stronger gun: weapon Lv2 from pilot Lv10, Lv3 from pilot Lv20. */
export function pilotStartingWeaponLevel(level: number): number {
  return level >= 20 ? 3 : level >= 10 ? 2 : 1;
}

/** One extra life from pilot Lv15, another from Lv30. */
export function pilotBonusLives(level: number): number {
  return (level >= 15 ? 1 : 0) + (level >= 30 ? 1 : 0);
}

/** One-line summary of the next perk milestone, for the hangar. */
export function nextPerkLabel(level: number): string | null {
  if (level < 10) return 'LV10: START WEAPON LV2';
  if (level < 15) return 'LV15: +1 LIFE';
  if (level < 20) return 'LV20: START WEAPON LV3';
  if (level < 30) return 'LV30: +1 LIFE';
  return null;
}

// ---- Storage ----

function toPilot(value: unknown): PilotLevel | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const { level, xp } = value as { level?: unknown; xp?: unknown };
  const isValid =
    typeof level === 'number' && Number.isFinite(level) && typeof xp === 'number' && Number.isFinite(xp);
  if (!isValid) {
    return null;
  }
  return {
    level: Math.max(1, Math.min(MAX_PILOT_LEVEL, Math.floor(level))),
    xp: Math.max(0, Math.floor(xp)),
  };
}

export function pilotFor(book: PilotLevelBook, shipId: ShipId): PilotLevel {
  return book[shipId] ?? { level: 1, xp: 0 };
}

export function readStoredPilotLevels(): PilotLevelBook {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(PILOT_LEVELS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const book: PilotLevelBook = {};
    for (const [shipId, value] of Object.entries(parsed)) {
      const pilot = toPilot(value);
      if (pilot) {
        book[shipId as ShipId] = pilot;
      }
    }
    return book;
  } catch {
    return {};
  }
}

export function writeStoredPilotLevels(book: PilotLevelBook): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(PILOT_LEVELS_STORAGE_KEY, JSON.stringify(book));
  } catch {
    return;
  }
}
