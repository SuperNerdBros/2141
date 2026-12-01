import {
  BIOME_PALETTES,
  BOSS_NAMES,
  ORIENTATION_SEQUENCE,
} from './constants';
import {
  createBaselineDifficultyProfile,
  type DifficultyProfile,
} from './difficultyScaler';
import { createSeededRandom, generateStageSeed } from './random';
import type {
  StageBlueprint,
  StageOrientation,
  TerrainSample,
  WaveEvent,
} from './types';

function resolveStageOrientation(
  stageNumber: number,
  preferredStartOrientation: StageOrientation
): StageOrientation {
  const startIndex = ORIENTATION_SEQUENCE.indexOf(preferredStartOrientation);
  const safeStartIndex = startIndex >= 0 ? startIndex : 0;
  const orientationIndex = (safeStartIndex + stageNumber - 1) % ORIENTATION_SEQUENCE.length;
  return ORIENTATION_SEQUENCE[orientationIndex];
}

function buildTerrainSamples(
  stageNumber: number,
  totalLength: number,
  segmentSpacing: number,
  seed: number
): TerrainSample[] {
  const rng = createSeededRandom(seed ^ 0x9e3779b9);
  const sampleCount = Math.ceil((totalLength + 900) / segmentSpacing);
  const samples: TerrainSample[] = [];

  let nearTarget = 22;
  let farTarget = 22;
  let nearCurrent = 18;
  let farCurrent = 18;

  const difficultyFactor = Math.min(1, 0.25 + stageNumber * 0.14);

  for (let index = 0; index <= sampleCount; index++) {
    const distance = index * segmentSpacing;
    const progress = distance / totalLength;
    const isIntroRunway = progress < 0.08;
    const isBossApproach = progress > 0.86;
    const shouldRetarget = index % 5 === 0;

    if (isIntroRunway || isBossApproach) {
      nearTarget = 16;
      farTarget = 16;
    } else if (shouldRetarget) {
      const corridorBias = rng.next();
      const maxThickness = 66 + difficultyFactor * 26;
      const isNarrowCanyon = corridorBias > 0.65;
      const isAsymmetricShift = corridorBias > 0.35 && corridorBias <= 0.65;

      if (isNarrowCanyon) {
        nearTarget = rng.range(36, maxThickness * 0.82);
        farTarget = rng.range(36, maxThickness * 0.82);
      } else if (isAsymmetricShift) {
        const shiftToNear = rng.next() > 0.5;
        nearTarget = shiftToNear ? rng.range(48, maxThickness) : rng.range(16, 30);
        farTarget = shiftToNear ? rng.range(16, 30) : rng.range(48, maxThickness);
      } else {
        nearTarget = rng.range(18, 42);
        farTarget = rng.range(18, 42);
      }
    }

    nearCurrent += (nearTarget - nearCurrent) * 0.32;
    farCurrent += (farTarget - farCurrent) * 0.32;

    const inCombatZone = progress >= 0.12 && progress <= 0.84;
    const isTurretSlot = inCombatZone && index % 6 === 0;
    const turretChance = 0.28 + difficultyFactor * 0.22;
    const hasNearTurret = isTurretSlot && rng.next() < turretChance;
    const hasFarTurret = isTurretSlot && !hasNearTurret && rng.next() < turretChance;

    samples.push({
      distance,
      nearWallThickness: nearCurrent,
      farWallThickness: farCurrent,
      hasNearTurret,
      hasFarTurret,
      turretsSpawned: false,
    });
  }

  return samples;
}

function buildWaveSchedule(
  stageNumber: number,
  totalLength: number,
  seed: number,
  spawnDensityMultiplier: number
): WaveEvent[] {
  const rng = createSeededRandom(seed ^ 0x517cc1b7);
  const waves: WaveEvent[] = [];
  const baseSpacing = Math.max(200, 290 - stageNumber * 16);
  const waveSpacing = Math.max(145, Math.round(baseSpacing / spawnDensityMultiplier));
  const firstWaveDistance = 240;
  const lastWaveDistance = totalLength * 0.88;
  // New formations join as stages climb, so early stages stay readable.
  const combatPatterns: WaveEvent['pattern'][] = [
    'sine-squad',
    'pincer',
    'carrier-escort',
    'bomber-line',
    'v-sweep',
    'snake-chain',
  ];
  if (stageNumber >= 2) {
    combatPatterns.push('loop-dive', 'wall-crawlers');
  }
  if (stageNumber >= 2) {
    combatPatterns.push('lancer-strike', 'splitter-drift');
  }
  if (stageNumber >= 3) {
    combatPatterns.push('rear-swarm', 'mine-pass', 'shield-wall');
  }
  if (stageNumber >= 4) {
    combatPatterns.push('sniper-nest');
  }
  // One ambush per stage from stage 2, at about the halfway mark.
  const ambushDistance = stageNumber >= 2 ? totalLength * 0.5 : Number.POSITIVE_INFINITY;
  let ambushPlaced = false;
  let gunshipPlaced = false;

  let waveIndex = 0;

  for (let distance = firstWaveDistance; distance <= lastWaveDistance; distance += waveSpacing) {
    const isSupplyMilestone = waveIndex > 0 && waveIndex % 3 === 0;
    const isAmbush = !ambushPlaced && !isSupplyMilestone && distance >= ambushDistance;
    if (isAmbush) {
      ambushPlaced = true;
    }
    // From stage 3 a gunship mini-boss raids at about three-quarters of the way.
    const isGunshipRaid =
      stageNumber >= 3 && !gunshipPlaced && !isSupplyMilestone && !isAmbush && distance >= totalLength * 0.75;
    if (isGunshipRaid) {
      gunshipPlaced = true;
    }
    const pattern = isAmbush
      ? 'ambush'
      : isGunshipRaid
        ? 'gunship-raid'
        : isSupplyMilestone
          ? 'supply-run'
          : rng.pick(combatPatterns);
    const baseCount = pattern === 'carrier-escort' ? 3 : pattern === 'supply-run' ? 2 : 4;
    const rawCount = baseCount + Math.min(3, Math.floor(stageNumber / 2));
    const scaledCount = isSupplyMilestone
      ? rawCount
      : Math.max(2, Math.min(9, Math.round(rawCount * spawnDensityMultiplier)));

    waves.push({
      triggerDistance: distance,
      spawned: false,
      pattern,
      enemyCount: scaledCount,
      crossAnchorRatio: rng.range(0.24, 0.76),
    });

    waveIndex++;
  }

  return waves;
}

export function generateStageBlueprint(
  stageNumber: number,
  preferredStartOrientation: StageOrientation,
  customSeed?: number,
  difficultyProfile: DifficultyProfile = createBaselineDifficultyProfile()
): StageBlueprint {
  const seed = customSeed ?? generateStageSeed(stageNumber);
  const orientation = resolveStageOrientation(stageNumber, preferredStartOrientation);
  const paletteIndex = (stageNumber - 1) % BIOME_PALETTES.length;
  const bossNameIndex = (stageNumber - 1) % BOSS_NAMES.length;
  // About 80s of flight before the boss on stage 1, growing to ~100s by stage 10 (scroll speed rises too).
  const totalLength = 8000 + stageNumber * 900;
  const scrollSpeed = 112 + Math.min(58, (stageNumber - 1) * 10);
  const segmentSpacing = 44;

  return {
    stageNumber,
    seed,
    biomeIndex: paletteIndex,
    orientation,
    palette: BIOME_PALETTES[paletteIndex],
    totalLength,
    scrollSpeed,
    segmentSpacing,
    terrainSamples: buildTerrainSamples(stageNumber, totalLength, segmentSpacing, seed),
    waves: buildWaveSchedule(
      stageNumber,
      totalLength,
      seed,
      difficultyProfile.spawnDensityMultiplier
    ),
    bossName: BOSS_NAMES[bossNameIndex],
    difficultyRank: difficultyProfile.rankLevel,
    difficultyTier: difficultyProfile.tier,
    spawnDensityMultiplier: difficultyProfile.spawnDensityMultiplier,
    enemySpeedMultiplier: difficultyProfile.enemySpeedMultiplier,
    enemyFireRateMultiplier: difficultyProfile.enemyFireRateMultiplier,
  };
}

export function sampleTerrainThicknessAt(
  blueprint: StageBlueprint,
  worldDistance: number
): { near: number; far: number } {
  const samples = blueprint.terrainSamples;
  const spacing = blueprint.segmentSpacing;
  const rawIndex = worldDistance / spacing;
  const lowIndex = Math.max(0, Math.min(samples.length - 2, Math.floor(rawIndex)));
  const fraction = Math.max(0, Math.min(1, rawIndex - lowIndex));

  const first = samples[lowIndex];
  const second = samples[lowIndex + 1];

  return {
    near: first.nearWallThickness + (second.nearWallThickness - first.nearWallThickness) * fraction,
    far: first.farWallThickness + (second.farWallThickness - first.farWallThickness) * fraction,
  };
}
