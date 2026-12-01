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

/** Hangar order: the starter first, then each ship in the order it unlocks. */
export const SHIP_SEQUENCE: ShipId[] = [
  'valkyrie',
  'vanguard',
  'nighthawk',
  'earthcat',
  'firebird',
  'khrobear',
  'thundersaur',
  'titan',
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
  vanguard: {
    id: 'vanguard',
    name: 'V-01 VANGUARD',
    tagline: 'ALL-ROUNDER · PULSE · 4 LIVES',
    accentColor: '#60a5fa',
    baseSpeed: 280,
    startingWeapon: 'pulse',
    startingLives: 4,
    preferredBitKind: 'assault',
    isHeavyChassis: false,
  },
  valkyrie: {
    id: 'valkyrie',
    name: 'X-07 VALKYRIE',
    tagline: 'INTERCEPTOR · HOMING · 3 LIVES',
    accentColor: '#f43f5e',
    baseSpeed: 330,
    startingWeapon: 'homing',
    startingLives: 3,
    preferredBitKind: 'assault',
    isHeavyChassis: false,
  },
  titan: {
    id: 'titan',
    name: 'T-99 TITAN',
    tagline: 'FORTRESS · LASER · 5 LIVES',
    accentColor: '#f59e0b',
    baseSpeed: 230,
    startingWeapon: 'laser',
    startingLives: 5,
    preferredBitKind: 'shield',
    isHeavyChassis: true,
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

/** One palette per stage tileset (terrain_biome_<index>.png), from the designer's colour table. */
export const BIOME_PALETTES: BiomePalette[] = [
  {
    // Heavy industrial steel lit by warm furnace amber.
    name: 'Orbital Foundry',
    backgroundTop: '#05070e',
    backgroundBottom: '#120e0b',
    nebulaTint: 'rgba(59, 36, 20, 0.5)',
    wallFill: '#1f2430',
    wallHighlight: '#333b4d',
    wallTrim: '#f59e0b',
    starPrimary: '#cbd5e1',
    starSecondary: '#fbbf24',
  },
  {
    // Claustrophobic living hive pulsing with crimson veins.
    name: 'Bio-Core Cavern',
    backgroundTop: '#0b040a',
    backgroundBottom: '#1a0712',
    nebulaTint: 'rgba(76, 17, 48, 0.5)',
    wallFill: '#2b1322',
    wallHighlight: '#472038',
    wallTrim: '#f43f5e',
    starPrimary: '#fda4af',
    starSecondary: '#e2e8f0',
  },
  {
    // Sub-zero glacial canyon glinting with sharp frost crystals.
    name: 'Cryo Trench',
    backgroundTop: '#040a14',
    backgroundBottom: '#081829',
    nebulaTint: 'rgba(17, 56, 84, 0.5)',
    wallFill: '#162c42',
    wallHighlight: '#254869',
    wallTrim: '#22d3ee',
    starPrimary: '#e0f2fe',
    starSecondary: '#7dd3fc',
  },
  {
    // Sun-scorched golden fortress baked in coronal glare.
    name: 'Solar Citadel',
    backgroundTop: '#120904',
    backgroundBottom: '#241106',
    nebulaTint: 'rgba(89, 42, 14, 0.5)',
    wallFill: '#2e2114',
    wallHighlight: '#4a3620',
    wallTrim: '#fb923c',
    starPrimary: '#fef08a',
    starSecondary: '#fdba74',
  },
  {
    // Gritty excavated rock laced with drill-rig ore seams.
    name: 'Asteroid Mines',
    backgroundTop: '#070609',
    backgroundBottom: '#14100d',
    nebulaTint: 'rgba(51, 37, 26, 0.5)',
    wallFill: '#26211d',
    wallHighlight: '#3d352e',
    wallTrim: '#d97706',
    starPrimary: '#d6d3d1',
    starSecondary: '#fcd34d',
  },
  {
    // Rain-slick midnight sprawl humming with synth-neon strips.
    name: 'Neon Megacity',
    backgroundTop: '#070514',
    backgroundBottom: '#140926',
    nebulaTint: 'rgba(59, 17, 84, 0.5)',
    wallFill: '#1c1b36',
    wallHighlight: '#2d2c54',
    wallTrim: '#ec4899',
    starPrimary: '#22d3ee',
    starSecondary: '#f472b6',
  },
  {
    // Cold skeletal wreckage haunted by dead arc-sparks.
    name: 'Derelict Hulk',
    backgroundTop: '#05070a',
    backgroundBottom: '#0d131a',
    nebulaTint: 'rgba(30, 46, 61, 0.5)',
    wallFill: '#1d252e',
    wallHighlight: '#303d4a',
    wallTrim: '#60a5fa',
    starPrimary: '#94a3b8',
    starSecondary: '#bfdbfe',
  },
  {
    // Smoldering basalt trenches split by searing magma veins.
    name: 'Volcanic Forge',
    backgroundTop: '#0e0404',
    backgroundBottom: '#210805',
    nebulaTint: 'rgba(82, 18, 10, 0.5)',
    wallFill: '#261816',
    wallHighlight: '#3d2622',
    wallTrim: '#ef4444',
    starPrimary: '#fca5a5',
    starSecondary: '#fb923c',
  },
  {
    // Dreamlike obsidian prisms refracting violet-teal starlight.
    name: 'Crystal Nebula',
    backgroundTop: '#080514',
    backgroundBottom: '#091821',
    nebulaTint: 'rgba(46, 22, 79, 0.5)',
    wallFill: '#211b3d',
    wallHighlight: '#342c5c',
    wallTrim: '#2dd4bf',
    starPrimary: '#c4b5fd',
    starSecondary: '#99f6e4',
  },
  {
    // Tangled orbital scrapyard encrusted in rusted wreckage.
    name: 'Junkyard Ring',
    backgroundTop: '#080706',
    backgroundBottom: '#17110c',
    nebulaTint: 'rgba(56, 35, 20, 0.5)',
    wallFill: '#2b201a',
    wallHighlight: '#453329',
    wallTrim: '#ea580c',
    starPrimary: '#d6d3d1',
    starSecondary: '#fdba74',
  },
  {
    // Pressurized abyssal conduit glowing with aerated coolant.
    name: 'Hydro Reactor',
    backgroundTop: '#030914',
    backgroundBottom: '#05192e',
    nebulaTint: 'rgba(12, 59, 94, 0.5)',
    wallFill: '#112842',
    wallHighlight: '#1d4066',
    wallTrim: '#38bdf8',
    starPrimary: '#bae6fd',
    starSecondary: '#67e8f9',
  },
  {
    // Ruined metal station strangled by bioluminescent flora.
    name: 'Overgrown Colony',
    backgroundTop: '#040b08',
    backgroundBottom: '#091a10',
    nebulaTint: 'rgba(21, 61, 34, 0.5)',
    wallFill: '#172e20',
    wallHighlight: '#264a34',
    wallTrim: '#4ade80',
    starPrimary: '#bbf7d0',
    starSecondary: '#cbd5e1',
  },
  {
    // Sterile monochrome testing bays fracturing with glitch static.
    name: 'Quantum Lab',
    backgroundTop: '#07080a',
    backgroundBottom: '#121417',
    nebulaTint: 'rgba(36, 41, 51, 0.5)',
    wallFill: '#272b33',
    wallHighlight: '#3f4552',
    wallTrim: '#06b6d4',
    starPrimary: '#f8fafc',
    starSecondary: '#67e8f9',
  },
  {
    // Turbulent upper-atmosphere dock lashed by yellow arcs.
    name: 'Storm Giant',
    backgroundTop: '#060712',
    backgroundBottom: '#10152b',
    nebulaTint: 'rgba(35, 45, 89, 0.5)',
    wallFill: '#1d2542',
    wallHighlight: '#2f3b66',
    wallTrim: '#facc15',
    starPrimary: '#e2e8f0',
    starSecondary: '#fef08a',
  },
  {
    // Eerie deep-space graveyard carved from colossal fossils.
    name: 'Bone Reef',
    backgroundTop: '#080706',
    backgroundBottom: '#14120e',
    nebulaTint: 'rgba(48, 42, 32, 0.5)',
    wallFill: '#2b2720',
    wallHighlight: '#453f34',
    wallTrim: '#e7e5e4',
    starPrimary: '#f5f5f4',
    starSecondary: '#fde68a',
  },
  {
    // Sleek chrome labyrinth flashing cold prismatic reflections.
    name: 'Mirror Maze',
    backgroundTop: '#06080f',
    backgroundBottom: '#111624',
    nebulaTint: 'rgba(38, 46, 71, 0.5)',
    wallFill: '#262c3b',
    wallHighlight: '#3e4861',
    wallTrim: '#a78bfa',
    starPrimary: '#f8fafc',
    starSecondary: '#67e8f9',
  },
  {
    // Chitinous hexagonal bastion sealed in glowing amber resin.
    name: 'Hive Fortress',
    backgroundTop: '#0c0803',
    backgroundBottom: '#1c1206',
    nebulaTint: 'rgba(71, 44, 11, 0.5)',
    wallFill: '#2e210f',
    wallHighlight: '#4a3519',
    wallTrim: '#f59e0b',
    starPrimary: '#fde68a',
    starSecondary: '#fed7aa',
  },
  {
    // Pitch-dark cybernetic trench traced by live circuit buses.
    name: 'Data Grid',
    backgroundTop: '#02080a',
    backgroundBottom: '#041418',
    nebulaTint: 'rgba(9, 54, 61, 0.5)',
    wallFill: '#0e262e',
    wallHighlight: '#173d4a',
    wallTrim: '#10b981',
    starPrimary: '#6ee7b7',
    starSecondary: '#a5f3fc',
  },
  {
    // Near-invisible void geometry outlined by eerie violet rifts.
    name: 'Dark Matter Rift',
    backgroundTop: '#030208',
    backgroundBottom: '#090417',
    nebulaTint: 'rgba(35, 13, 69, 0.5)',
    wallFill: '#120c24',
    wallHighlight: '#20163d',
    wallTrim: '#a855f7',
    starPrimary: '#d8b4fe',
    starSecondary: '#94a3b8',
  },
  {
    // Imperial obsidian dreadnought bristling with crimson armor.
    name: 'Throne of Khro',
    backgroundTop: '#0a0305',
    backgroundBottom: '#1a0509',
    nebulaTint: 'rgba(71, 12, 23, 0.5)',
    wallFill: '#241116',
    wallHighlight: '#3b1c24',
    wallTrim: '#dc2626',
    starPrimary: '#fecaca',
    starSecondary: '#f87171',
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
  swooper: { radius: 12, health: 26, score: 160, speed: 210 },
  weaver: { radius: 11, health: 14, score: 90, speed: 135 },
  lancer: { radius: 12, health: 34, score: 220, speed: 120 },
  'mine-layer': { radius: 18, health: 80, score: 380, speed: 70 },
  splitter: { radius: 18, health: 60, score: 300, speed: 85 },
  'splitter-shard': { radius: 8, health: 8, score: 60, speed: 150 },
  sniper: { radius: 14, health: 44, score: 340, speed: 90 },
  'shield-bearer': { radius: 20, health: 140, score: 420, speed: 65 },
  gunship: { radius: 32, health: 520, score: 1500, speed: 55 },
};
