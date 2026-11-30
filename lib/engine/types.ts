export type StageOrientation = 'horizontal' | 'bottom-to-top' | 'top-to-bottom';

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

export type ShipId = 'vanguard' | 'valkyrie' | 'titan';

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
  | 'supply-pod';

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
  pattern: 'sine-squad' | 'pincer' | 'carrier-escort' | 'bomber-line' | 'supply-run';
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

export interface HudSnapshot {
  phase: GamePhase;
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
  soundMuted: boolean;
  tutorial: TutorialSnapshot | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
}
