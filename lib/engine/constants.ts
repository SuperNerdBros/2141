import type {
  BiomePalette,
  EnemyKind,
  PowerUpKind,
  ShipId,
  ShipSpec,
  StageOrientation,
  WeaponKind,
} from './types';

export const FIXED_TIME_STEP = 1 / 60;
export const MAX_FRAME_DELTA = 0.05;
export const SHORT_AXIS_LOGICAL_SIZE = 420;
export const MAX_DEVICE_PIXEL_RATIO = 2;
export const TOUCH_SENSITIVITY = 1.25;
export const HUD_EMIT_INTERVAL = 0.065;
export const PLAYER_BASE_SPEED = 245;
export const PLAYER_SPEED_STEP = 28;
export const PLAYER_MAX_SPEED_LEVEL = 4;
export const PLAYER_MAX_WEAPON_LEVEL = 3;
export const PLAYER_HITBOX_RADIUS = 10;
export const BARREL_ROLL_DURATION = 0.56;
export const BARREL_ROLL_COOLDOWN = 0.35;
export const BARREL_ROLL_DEFLECT_RADIUS = 30;
export const WAVE_CHARGE_RATE = 0.72;
export const MAX_PARTICLES = 260;
export const MAX_PROJECTILES = 360;
export const MAX_BIT_DRONES = 2;
export const HIGH_SCORE_STORAGE_KEY = 'game_2141_high_score';
export const DAILY_HIGH_SCORE_STORAGE_KEY = 'game_2141_daily_high_score';

export const SHIP_SEQUENCE: ShipId[] = [
  'nighthawk',
  'khrobear',
  'earthcat',
  'thundersaur',
  'firebird',
];

export const SHIP_SPECS: Record<ShipId, ShipSpec> = {
  nighthawk: {
    id: 'nighthawk',
    name: 'N-17 NIGHTHAWK',
    tagline: 'STEALTH · LASER · 3 LIVES',
    accentColor: '#a78bfa',
    baseSpeed: 305,
    startingWeapon: 'laser',
    startingLives: 3,
    preferredBitKind: 'assault',
    isHeavyChassis: false,
  },
  khrobear: {
    id: 'khrobear',
    name: 'I-30 KHROBEAR',
    tagline: 'ARMORED · SPREAD · 4 LIVES',
    accentColor: '#38bdf8',
    baseSpeed: 235,
    startingWeapon: 'spread',
    startingLives: 4,
    preferredBitKind: 'shield',
    isHeavyChassis: true,
  },
  earthcat: {
    id: 'earthcat',
    name: 'RS-23 EARTHCAT',
    tagline: 'HUNTER · SEEKER · 3 LIVES',
    accentColor: '#34d399',
    baseSpeed: 285,
    startingWeapon: 'homing',
    startingLives: 3,
    preferredBitKind: 'assault',
    isHeavyChassis: false,
  },
  thundersaur: {
    id: 'thundersaur',
    name: 'T-16 THUNDERSAUR',
    tagline: 'SHOCK · PULSE · 4 LIVES',
    accentColor: '#facc15',
    baseSpeed: 255,
    startingWeapon: 'pulse',
    startingLives: 4,
    preferredBitKind: 'shield',
    isHeavyChassis: true,
  },
  firebird: {
    id: 'firebird',
    name: 'S-16 FIREBIRD',
    tagline: 'STRIKER · SPREAD · 3 LIVES',
    accentColor: '#f97316',
    baseSpeed: 295,
    startingWeapon: 'spread',
    startingLives: 3,
    preferredBitKind: 'assault',
    isHeavyChassis: false,
  },
};

export const ORIENTATION_SEQUENCE: StageOrientation[] = [
  'horizontal',
  'diagonal-ne',
  'bottom-to-top',
  'diagonal-nw',
  'horizontal-reverse',
  'diagonal-sw',
  'top-to-bottom',
  'diagonal-se',
];

export const ORIENTATION_LABELS: Record<StageOrientation, string> = {
  horizontal: 'East →',
  'diagonal-ne': 'NE ↗',
  'bottom-to-top': 'North ↑',
  'diagonal-nw': 'NW ↖',
  'horizontal-reverse': 'West ←',
  'diagonal-sw': 'SW ↙',
  'top-to-bottom': 'South ↓',
  'diagonal-se': 'SE ↘',
};

export const WEAPON_LABELS: Record<WeaponKind, string> = {
  pulse: 'Pulse',
  spread: 'Spread',
  laser: 'Rail Laser',
  homing: 'Seeker',
};

export const POWERUP_COLORS: Record<PowerUpKind, string> = {
  spread: '#f59e0b',
  laser: '#38bdf8',
  homing: '#a855f7',
  'force-pod': '#f97316',
  speed: '#10b981',
  shield: '#22d3ee',
};

export const POWERUP_SHORT_CODES: Record<PowerUpKind, string> = {
  spread: 'S',
  laser: 'L',
  homing: 'H',
  'force-pod': 'F',
  speed: 'V',
  shield: 'B',
};

export const BIOME_PALETTES: BiomePalette[] = [
  {
    name: 'Orbital Foundry',
    backgroundTop: '#060913',
    backgroundBottom: '#0d1526',
    nebulaTint: 'rgba(56, 189, 248, 0.09)',
    wallFill: '#1b2436',
    wallHighlight: '#334155',
    wallTrim: '#f59e0b',
    starPrimary: '#cbd5e1',
    starSecondary: '#64748b',
  },
  {
    name: 'Bio-Core Cavern',
    backgroundTop: '#0b0714',
    backgroundBottom: '#1a1026',
    nebulaTint: 'rgba(239, 68, 68, 0.09)',
    wallFill: '#291b2e',
    wallHighlight: '#4a2b4f',
    wallTrim: '#fb7185',
    starPrimary: '#e2e8f0',
    starSecondary: '#94a3b8',
  },
  {
    name: 'Cryo Trench',
    backgroundTop: '#050c14',
    backgroundBottom: '#0a1f2e',
    nebulaTint: 'rgba(34, 211, 238, 0.1)',
    wallFill: '#142938',
    wallHighlight: '#234961',
    wallTrim: '#38bdf8',
    starPrimary: '#e0f2fe',
    starSecondary: '#7dd3fc',
  },
  {
    name: 'Solar Citadel',
    backgroundTop: '#120906',
    backgroundBottom: '#24140b',
    nebulaTint: 'rgba(245, 158, 11, 0.1)',
    wallFill: '#331f14',
    wallHighlight: '#543522',
    wallTrim: '#fbbf24',
    starPrimary: '#fef3c7',
    starSecondary: '#d97706',
  },
];

export const BOSS_NAMES = [
  'Dreadnought Core',
  'Sentinel Spire',
  'Abyssal Leviathan',
  'Obsidian Foundry',
  'Hyperion Maw',
  'Valkyrie Bastion',
];

export const ENEMY_SPECS: Record<
  EnemyKind,
  { radius: number; health: number; score: number; speed: number }
> = {
  drone: { radius: 13, health: 22, score: 120, speed: 125 },
  interceptor: { radius: 12, health: 30, score: 180, speed: 195 },
  turret: { radius: 14, health: 48, score: 240, speed: 0 },
  carrier: { radius: 22, health: 115, score: 450, speed: 78 },
  bomber: { radius: 18, health: 72, score: 320, speed: 95 },
  'supply-pod': { radius: 14, health: 36, score: 250, speed: 110 },
};
