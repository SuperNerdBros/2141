export type DifficultyTier = 'RECRUIT' | 'STANDARD' | 'VETERAN' | 'ACE' | 'OVERDRIVE';

export interface StagePerformanceMetrics {
  shotsFired: number;
  shotsHit: number;
  hitRate: number;
  enemiesKilled: number;
  averageTimeToKill: number;
  deaths: number;
  deathsPerMinute: number;
  stageDuration: number;
  previousRank: number;
  newRank: number;
  accuracyDelta: number;
  lethalityDelta: number;
  survivalDelta: number;
  netDelta: number;
  tier: DifficultyTier;
  spawnDensityMultiplier: number;
  enemySpeedMultiplier: number;
  enemyFireRateMultiplier: number;
}

export interface DifficultyProfile {
  rankLevel: number;
  tier: DifficultyTier;
  spawnDensityMultiplier: number;
  enemySpeedMultiplier: number;
  enemyFireRateMultiplier: number;
  lastMetrics: StagePerformanceMetrics | null;
}

export const MIN_RANK_LEVEL = 0.72;
export const MAX_RANK_LEVEL = 1.55;
export const BASELINE_HIT_RATE = 0.42;
export const BASELINE_TIME_TO_KILL = 2.8;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function resolveTierFromRank(rankLevel: number): DifficultyTier {
  if (rankLevel < 0.86) {
    return 'RECRUIT';
  }
  if (rankLevel < 1.08) {
    return 'STANDARD';
  }
  if (rankLevel < 1.25) {
    return 'VETERAN';
  }
  if (rankLevel < 1.42) {
    return 'ACE';
  }
  return 'OVERDRIVE';
}

function computeMultipliersForRank(rankLevel: number): {
  spawnDensityMultiplier: number;
  enemySpeedMultiplier: number;
  enemyFireRateMultiplier: number;
} {
  const rankOffset = rankLevel - 1;
  return {
    spawnDensityMultiplier: clamp(1 + rankOffset * 0.85, 0.78, 1.5),
    enemySpeedMultiplier: clamp(1 + rankOffset * 0.65, 0.85, 1.38),
    enemyFireRateMultiplier: clamp(1 + rankOffset * 0.45, 0.88, 1.25),
  };
}

export function createBaselineDifficultyProfile(): DifficultyProfile {
  return {
    rankLevel: 1,
    tier: 'STANDARD',
    spawnDensityMultiplier: 1,
    enemySpeedMultiplier: 1,
    enemyFireRateMultiplier: 1,
    lastMetrics: null,
  };
}

export class DifficultyScaler {
  private rankLevel = 1;
  private shotsFired = 0;
  private shotsHit = 0;
  private enemiesKilled = 0;
  private cumulativeTimeToKill = 0;
  private stageDeaths = 0;
  private stageDuration = 0;
  private lastMetrics: StagePerformanceMetrics | null = null;

  resetForNewRun(): void {
    this.rankLevel = 1;
    this.lastMetrics = null;
    this.beginStage();
  }

  beginStage(): void {
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.enemiesKilled = 0;
    this.cumulativeTimeToKill = 0;
    this.stageDeaths = 0;
    this.stageDuration = 0;
  }

  recordStageTime(dt: number): void {
    this.stageDuration += dt;
  }

  recordShotFired(count = 1): void {
    this.shotsFired += count;
  }

  recordShotHit(): void {
    this.shotsHit++;
  }

  recordEnemyKill(enemyLifetimeSeconds: number): void {
    const clampedLifetime = clamp(enemyLifetimeSeconds, 0.15, 12);
    this.enemiesKilled++;
    this.cumulativeTimeToKill += clampedLifetime;
  }

  recordPlayerDeath(): void {
    this.stageDeaths++;
  }

  completeStageAndAdapt(): DifficultyProfile {
    const previousRank = this.rankLevel;
    const hitRate =
      this.shotsFired > 0 ? clamp(this.shotsHit / this.shotsFired, 0, 1) : BASELINE_HIT_RATE;
    const averageTimeToKill =
      this.enemiesKilled > 0
        ? this.cumulativeTimeToKill / this.enemiesKilled
        : BASELINE_TIME_TO_KILL;
    const activeMinutes = Math.max(0.5, this.stageDuration / 60);
    const deathsPerMinute = this.stageDeaths / activeMinutes;

    const accuracyDelta = clamp((hitRate - BASELINE_HIT_RATE) * 0.34, -0.14, 0.16);
    const lethalityDelta = clamp(
      (BASELINE_TIME_TO_KILL - averageTimeToKill) * 0.075,
      -0.14,
      0.16
    );
    const survivedCleanly = this.stageDeaths === 0;
    const survivalDelta = survivedCleanly
      ? 0.08
      : -Math.min(0.28, this.stageDeaths * 0.085 + deathsPerMinute * 0.045);

    const netDelta = clamp(accuracyDelta + lethalityDelta + survivalDelta, -0.22, 0.24);
    this.rankLevel = clamp(previousRank + netDelta, MIN_RANK_LEVEL, MAX_RANK_LEVEL);
    const nextMultipliers = computeMultipliersForRank(this.rankLevel);
    const nextTier = resolveTierFromRank(this.rankLevel);

    this.lastMetrics = {
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      hitRate,
      enemiesKilled: this.enemiesKilled,
      averageTimeToKill,
      deaths: this.stageDeaths,
      deathsPerMinute,
      stageDuration: this.stageDuration,
      previousRank,
      newRank: this.rankLevel,
      accuracyDelta,
      lethalityDelta,
      survivalDelta,
      netDelta,
      tier: nextTier,
      spawnDensityMultiplier: nextMultipliers.spawnDensityMultiplier,
      enemySpeedMultiplier: nextMultipliers.enemySpeedMultiplier,
      enemyFireRateMultiplier: nextMultipliers.enemyFireRateMultiplier,
    };

    this.beginStage();
    return this.getProfile();
  }

  getProfile(): DifficultyProfile {
    const multipliers = computeMultipliersForRank(this.rankLevel);
    return {
      rankLevel: this.rankLevel,
      tier: resolveTierFromRank(this.rankLevel),
      spawnDensityMultiplier: multipliers.spawnDensityMultiplier,
      enemySpeedMultiplier: multipliers.enemySpeedMultiplier,
      enemyFireRateMultiplier: multipliers.enemyFireRateMultiplier,
      lastMetrics: this.lastMetrics,
    };
  }
}
