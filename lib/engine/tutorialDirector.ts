import type { PowerUpKind, TutorialSnapshot, TutorialStepId } from './types';

export interface TutorialStepSpec {
  id: TutorialStepId;
  stepNumber: number;
  title: string;
  instruction: string;
  objectiveLabel: string;
  goalCount: number;
  featuredItems: PowerUpKind[];
}

export interface TutorialState {
  stepIndex: number;
  progress: number;
  stepElapsed: number;
  respawnCooldown: number;
  collectedSpeed: boolean;
  collectedShield: boolean;
  podEquipped: boolean;
  podToggled: boolean;
}

export const TUTORIAL_ITEM_GUIDE: {
  kind: PowerUpKind;
  code: string;
  name: string;
  detail: string;
}[] = [
  { kind: 'spread', code: 'S', name: 'Spread', detail: 'Wide multi-shot fan' },
  { kind: 'laser', code: 'L', name: 'Rail Laser', detail: 'Piercing twin beams' },
  { kind: 'homing', code: 'H', name: 'Seeker', detail: 'Auto-locking missiles' },
  { kind: 'force-pod', code: 'F', name: 'Force & Bits', detail: 'Pod + 2 wingman drones' },
  { kind: 'speed', code: 'V', name: 'Thruster', detail: 'Faster speed & fire rate' },
  { kind: 'shield', code: 'B', name: 'Barrier', detail: 'Absorbs 1 direct hit' },
];

export const TUTORIAL_STEPS: TutorialStepSpec[] = [
  {
    id: 'movement',
    stepNumber: 1,
    title: 'FLIGHT & TARGETING',
    instruction: 'DRAG OR USE WASD TO FLY · HOLD FIRE TO DESTROY DRONES',
    objectiveLabel: 'TARGETS',
    goalCount: 3,
    featuredItems: [],
  },
  {
    id: 'weapons',
    stepNumber: 2,
    title: 'WEAPON CORES (S · L · H)',
    instruction: 'SPREAD FAN · PIERCING LASER · HOMING SEEKERS · MATCH TO LEVEL UP',
    objectiveLabel: 'CORES',
    goalCount: 2,
    featuredItems: ['spread', 'laser', 'homing'],
  },
  {
    id: 'speed-shield',
    stepNumber: 3,
    title: 'THRUSTER (V) & BARRIER (B)',
    instruction: 'V BOOSTS SPEED & CADENCE · B WRAPS SHIP IN A 1-HIT SHIELD',
    objectiveLabel: 'UPGRADES',
    goalCount: 2,
    featuredItems: ['speed', 'shield'],
  },
  {
    id: 'force-pod',
    stepNumber: 4,
    title: 'FORCE POD (F) — DOCK & ORBIT',
    instruction: 'GRAB F FOR A BULLET-BLOCKING POD · TAP ORBIT POD OR PRESS C',
    objectiveLabel: 'POD SYNC',
    goalCount: 2,
    featuredItems: ['force-pod'],
  },
  {
    id: 'bit-drones',
    stepNumber: 5,
    title: 'WINGMAN BIT DRONES (F ×2)',
    instruction: 'EXTRA F ORBS ADD SHIELD & ASSAULT BITS THAT BLOCK & FIRE',
    objectiveLabel: 'BIT DRONES',
    goalCount: 2,
    featuredItems: ['force-pod'],
  },
  {
    id: 'wave-cannon',
    stepNumber: 6,
    title: 'CHARGED WAVE CANNON',
    instruction: 'HOLD FIRE TO CHARGE WAVE · TAP WAVE OR PRESS SHIFT TO BLAST',
    objectiveLabel: 'WAVE SHOT',
    goalCount: 1,
    featuredItems: [],
  },
  {
    id: 'complete',
    stepNumber: 6,
    title: 'PILOT CERTIFIED',
    instruction: 'ALL SYSTEMS & UPGRADES MASTERED — READY FOR SORTIE',
    objectiveLabel: 'COMPLETE',
    goalCount: 1,
    featuredItems: ['spread', 'laser', 'homing', 'force-pod', 'speed', 'shield'],
  },
];

export const PLAYABLE_TUTORIAL_STEP_COUNT = TUTORIAL_STEPS.length - 1;

export function createInitialTutorialState(): TutorialState {
  return {
    stepIndex: 0,
    progress: 0,
    stepElapsed: 0,
    respawnCooldown: 0,
    collectedSpeed: false,
    collectedShield: false,
    podEquipped: false,
    podToggled: false,
  };
}

export function getCurrentTutorialStepSpec(state: TutorialState): TutorialStepSpec {
  const safeIndex = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, state.stepIndex));
  return TUTORIAL_STEPS[safeIndex];
}

export function buildTutorialSnapshot(state: TutorialState): TutorialSnapshot {
  const spec = getCurrentTutorialStepSpec(state);
  return {
    stepId: spec.id,
    stepNumber: spec.stepNumber,
    totalSteps: PLAYABLE_TUTORIAL_STEP_COUNT,
    title: spec.title,
    instruction: spec.instruction,
    objectiveLabel: spec.objectiveLabel,
    progress: Math.min(spec.goalCount, state.progress),
    goalCount: spec.goalCount,
    featuredItems: spec.featuredItems,
  };
}
