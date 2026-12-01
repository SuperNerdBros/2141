import type { ShipId } from './types';

/** Career progress that survives between runs; drives which hangar ships are unlocked. */
export interface PilotProgress {
  highestStageCleared: number;
  bossesDefeated: number;
}

interface UnlockRule {
  /** Short line shown on the title hangar while the ship is locked. */
  hint: string;
  /** Shown on the unlock reveal: what the pilot did to earn it. */
  earned: string;
  isMet: (progress: PilotProgress) => boolean;
}

const PILOT_PROGRESS_STORAGE_KEY = 'game_2141_pilot_progress';

/** Every ship but the X-07 Valkyrie (the starter) is earned. Ships missing from this table are unlocked from the start. */
export const SHIP_UNLOCK_RULES: Partial<Record<ShipId, UnlockRule>> = {
  vanguard: stageRule(1),
  nighthawk: stageRule(2),
  earthcat: stageRule(3),
  firebird: stageRule(4),
  khrobear: stageRule(5),
  thundersaur: bossRule(10),
  titan: bossRule(20),
};

function stageRule(stage: number): UnlockRule {
  return {
    hint: `CLEAR STAGE ${stage} TO UNLOCK`,
    earned: `STAGE ${stage} CLEARED`,
    isMet: (progress) => progress.highestStageCleared >= stage,
  };
}

function bossRule(bosses: number): UnlockRule {
  return {
    hint: `DEFEAT ${bosses} BOSSES TO UNLOCK`,
    earned: `${bosses} BOSSES DEFEATED`,
    isMet: (progress) => progress.bossesDefeated >= bosses,
  };
}

export function createEmptyProgress(): PilotProgress {
  return { highestStageCleared: 0, bossesDefeated: 0 };
}

export function isShipUnlocked(shipId: ShipId, progress: PilotProgress): boolean {
  const rule = SHIP_UNLOCK_RULES[shipId];
  return !rule || rule.isMet(progress);
}

export function shipLockHint(shipId: ShipId, progress: PilotProgress): string | null {
  const rule = SHIP_UNLOCK_RULES[shipId];
  return rule && !rule.isMet(progress) ? rule.hint : null;
}

/** Record a cleared stage (its boss is down) and return the progress plus any ships it just unlocked. */
export function recordStageClear(
  progress: PilotProgress,
  stageNumber: number
): { progress: PilotProgress; newlyUnlocked: ShipId[] } {
  const next: PilotProgress = {
    highestStageCleared: Math.max(progress.highestStageCleared, stageNumber),
    bossesDefeated: progress.bossesDefeated + 1,
  };
  const newlyUnlocked = (Object.keys(SHIP_UNLOCK_RULES) as ShipId[]).filter(
    (shipId) => !isShipUnlocked(shipId, progress) && isShipUnlocked(shipId, next)
  );
  return { progress: next, newlyUnlocked };
}

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function readStoredProgress(): PilotProgress {
  if (typeof window === 'undefined') {
    return createEmptyProgress();
  }
  try {
    const raw = window.localStorage.getItem(PILOT_PROGRESS_STORAGE_KEY);
    if (!raw) {
      return createEmptyProgress();
    }
    const parsed = JSON.parse(raw) as Partial<Record<keyof PilotProgress, unknown>>;
    return {
      highestStageCleared: toCount(parsed.highestStageCleared),
      bossesDefeated: toCount(parsed.bossesDefeated),
    };
  } catch {
    return createEmptyProgress();
  }
}

export function writeStoredProgress(progress: PilotProgress): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(PILOT_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    return;
  }
}
