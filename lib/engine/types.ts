import type { ControlActionId, ControlBindings } from './controlBindings';
import type { DifficultyTier, StagePerformanceMetrics } from './difficultyScaler';

export type StageOrientation =
  | 'horizontal'
  | 'diagonal-ne'
  | 'bottom-to-top'
  | 'diagonal-nw'
  | 'horizontal-reverse'
  | 'diagonal-sw'
  | 'top-to-bottom'
  | 'diagonal-se';

export type RunMode = 'arcade' | 'daily';

export type GamePhase =
  | 'TITLE_MENU'
  | 'TUTORIAL'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export type TutorialStepId =
  | 'movement'
  | 'weapons'
  | 'speed-shield'
  | 'force-pod'
  | 'bit-drones'
  | 'wave-cannon'
  | 'complete';

export type WeaponKind = 'pulse' | 'spread' | 'laser' | 'homing';

export type ShipId =
  | 'nighthawk'
  | 'khrobear'
  | 'earthcat'
  | 'thundersaur'
  | 'firebird'
  | 'vanguard'
  | 'valkyrie'
  | 'titan';

export type BitDroneKind = 'shield' | 'assault';

export interface BitDroneEntity {
  kind: BitDroneKind;
  slot: -1 | 1;
  x: number;
  y: number;
  muzzleFlashTimer: number;
}

export interface ShipSpec {
  id: ShipId;
  name: string;
  tagline: string;
  accentColor: string;
  baseSpeed: number;
  startingWeapon: WeaponKind;
  startingLives: number;
  preferredBitKind: BitDroneKind;
  isHeavyChassis: boolean;
}

export type PowerUpKind =
  | 'spread'
  | 'laser'
  | 'homing'
  | 'force-pod'
  | 'speed'
  | 'shield';

export type EnemyKind =
  | 'drone'
  | 'interceptor'
  | 'turret'
  | 'carrier'
  | 'bomber'
  | 'supply-pod'
  | 'swooper'
  | 'weaver'
  | 'lancer'
  | 'mine-layer'
  | 'splitter'
  | 'splitter-shard'
  | 'sniper'
  | 'shield-bearer'
  | 'gunship';

export type ExplosionKind =
  | 'hit-spark'
  | 'hit-shield'
  | 'fireball'
  | 'shrapnel'
  | 'shockwave'
  | 'plasma-cyan'
  | 'plasma-magenta'
  | 'mega';

export interface Vector2 {
  x: number;
  y: number;
}

export interface Bounds {
  width: number;
  height: number;
}

export interface BiomePalette {
  name: string;
  backgroundTop: string;
  backgroundBottom: string;
  nebulaTint: string;
  wallFill: string;
  wallHighlight: string;
  wallTrim: string;
  starPrimary: string;
  starSecondary: string;
}

export interface PlayerState {
  shipId: ShipId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bankAxis: number;
  muzzleFlashTimer: number;
  radius: number;
  lives: number;
  maxLives: number;
  hasShield: boolean;
  weapon: WeaponKind;
  weaponLevel: number;
  speedLevel: number;
  fireCooldown: number;
  chargeProgress: number;
  isCharging: boolean;
  invulnerabilityTimer: number;
  hitFlashTimer: number;
  thrusterPhase: number;
  barrelRollTimer: number;
  barrelRollCooldown: number;
  barrelRollDirection: -1 | 1;
  hasForcePod: boolean;
  forcePodAttached: boolean;
  forcePodX: number;
  forcePodY: number;
  forcePodAngle: number;
  bitDrones: BitDroneEntity[];
}

export interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  deflected: boolean;
  kind: 'pulse' | 'laser' | 'wave' | 'missile' | 'enemy-orb' | 'enemy-beam' | 'mine';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  piercing: boolean;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * How an enemy flies. 'cruise' keeps the per-kind default movement; the rest are set by a wave.
 * - v-sweep: straight in as a V, then peels toward the player
 * - snake: chain following one wavy path
 * - loop-dive: flies in, loops, then dives at where the player was
 * - from-behind: enters from the player's side of the screen and flies out ahead
 * - wall-crawl: hugs a wall's edge, crawling toward the player
 * - ambush: rushes to a hold point, hovers firing, then charges out
 * - charge: slows to line up on the player, then dashes straight through
 */
export type FlightPattern =
  | 'cruise'
  | 'v-sweep'
  | 'snake'
  | 'loop-dive'
  | 'from-behind'
  | 'wall-crawl'
  | 'ambush'
  | 'charge';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  health: number;
  maxHealth: number;
  scoreValue: number;
  age: number;
  fireTimer: number;
  muzzleFlashTimer: number;
  phaseOffset: number;
  anchorSide: 'near' | 'far' | 'none';
  hitFlashTimer: number;
  guaranteedDrop: boolean;
  flight: FlightPattern;
  /** Per-flight parameters (loop direction, hold point, …); meaning depends on `flight`. */
  flightA: number;
  flightB: number;
  /** Extra sprite rotation so the enemy faces where it is flying (0 = default facing). */
  turnAngle: number;
}

export interface BossTurret {
  id: number;
  offsetAlong: number;
  offsetCross: number;
  worldX: number;
  worldY: number;
  radius: number;
  health: number;
  maxHealth: number;
  fireTimer: number;
  muzzleFlashTimer: number;
  hitFlashTimer: number;
  destroyed: boolean;
}

export interface BossEntity {
  active: boolean;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  radius: number;
  health: number;
  maxHealth: number;
  phase: 1 | 2 | 3;
  age: number;
  attackTimer: number;
  attackPatternIndex: number;
  spiralBurstsRemaining: number;
  spiralTickTimer: number;
  spiralAngle: number;
  escortCooldown: number;
  beamChargeTimer: number;
  beamActiveTimer: number;
  beamAngle: number;
  beamSweepRate: number;
  hitFlashTimer: number;
  turrets: BossTurret[];
}

export interface PowerUpEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PowerUpKind;
  radius: number;
  age: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface ExplosionEntity {
  kind: ExplosionKind;
  x: number;
  y: number;
  size: number;
  age: number;
  delay: number;
  duration: number;
  rotation: number;
}

export interface StarEntity {
  x: number;
  y: number;
  depth: number;
  size: number;
}

export interface TerrainSample {
  distance: number;
  nearWallThickness: number;
  farWallThickness: number;
  hasNearTurret: boolean;
  hasFarTurret: boolean;
  turretsSpawned: boolean;
}

export interface WaveEvent {
  triggerDistance: number;
  spawned: boolean;
  pattern:
    | 'sine-squad'
    | 'pincer'
    | 'carrier-escort'
    | 'bomber-line'
    | 'supply-run'
    | 'v-sweep'
    | 'snake-chain'
    | 'loop-dive'
    | 'rear-swarm'
    | 'wall-crawlers'
    | 'ambush'
    | 'lancer-strike'
    | 'mine-pass'
    | 'splitter-drift'
    | 'sniper-nest'
    | 'shield-wall'
    | 'gunship-raid';
  enemyCount: number;
  crossAnchorRatio: number;
}

export interface StageBlueprint {
  stageNumber: number;
  seed: number;
  biomeIndex: number;
  orientation: StageOrientation;
  palette: BiomePalette;
  totalLength: number;
  scrollSpeed: number;
  segmentSpacing: number;
  terrainSamples: TerrainSample[];
  waves: WaveEvent[];
  bossName: string;
  difficultyRank: number;
  difficultyTier: DifficultyTier;
  spawnDensityMultiplier: number;
  enemySpeedMultiplier: number;
  enemyFireRateMultiplier: number;
}

export interface InputState {
  pointerActive: boolean;
  pointerId: number | null;
  lastPointerX: number;
  lastPointerY: number;
  accumulatedDeltaX: number;
  accumulatedDeltaY: number;
  keyUp: boolean;
  keyDown: boolean;
  keyLeft: boolean;
  keyRight: boolean;
  fireHeld: boolean;
  chargeHeld: boolean;
  wavePulseRequested: boolean;
  podToggleRequested: boolean;
  barrelRollRequested: boolean;
}

export interface TutorialSnapshot {
  stepId: TutorialStepId;
  stepNumber: number;
  totalSteps: number;
  title: string;
  instruction: string;
  objectiveLabel: string;
  progress: number;
  goalCount: number;
  featuredItems: PowerUpKind[];
}

export interface StageClearSummary {
  stageNumber: number;
  combatScore: number;
  turretScore: number;
  pickupScore: number;
  deflectScore: number;
  bossBounty: number;
  stageTotalScore: number;
  stageEnemiesDefeated: number;
  stageTurretsDestroyed: number;
  stagePickupsCollected: number;
  stageDeflections: number;
  performance: StagePerformanceMetrics;
}

export interface HudSnapshot {
  phase: GamePhase;
  runMode: RunMode;
  dailyDateKey: string;
  dailySeed: number;
  dailyHighScore: number;
  shipId: ShipId;
  score: number;
  highScore: number;
  stageNumber: number;
  stageSeed: number;
  biomeName: string;
  orientation: StageOrientation;
  lives: number;
  maxLives: number;
  hasShield: boolean;
  weapon: WeaponKind;
  weaponLevel: number;
  speedLevel: number;
  hasForcePod: boolean;
  forcePodAttached: boolean;
  bitDroneCount: number;
  chargeRatio: number;
  stageProgress: number;
  bossActive: boolean;
  bossWarning: boolean;
  bossName: string;
  bossHealthRatio: number;
  bossPhase: 1 | 2 | 3;
  bossArmored: boolean;
  enemiesDefeated: number;
  difficultyTier: DifficultyTier;
  soundMuted: boolean;
  /** Hangar hint for the selected ship while it is still locked; null once flyable. */
  selectedShipLockHint: string | null;
  unlockedShipIds: ShipId[];
  /** Ship whose unlock reveal is on screen (shown before the stage-clear summary), or null. */
  unlockReveal: ShipId | null;
  /** Pilot level and progress to the next level for the selected ship. */
  pilotLevel: number;
  pilotXpFraction: number;
  pilotNextPerk: string | null;
  tutorial: TutorialSnapshot | null;
  stageClearSummary: StageClearSummary | null;
  controlBindings: ControlBindings;
  settingsOpen: boolean;
  listeningControlAction: ControlActionId | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
}
