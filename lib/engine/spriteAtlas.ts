import type { EnemyKind, ExplosionKind, PowerUpKind, ShipId } from './types';

/** terrain_biome_0..19.png, one per stage theme. */
const BIOME_TILESET_COUNT = 20;

export interface SpriteStrip {
  image: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  loaded: boolean;
}

export interface BiomeTileAtlas {
  patternCanvas: HTMLCanvasElement;
  trimCanvas: HTMLCanvasElement;
  loaded: boolean;
}

export interface SpriteAtlas {
  ships: Record<ShipId, SpriteStrip>;
  shipsTopDown: Record<ShipId, SpriteStrip>;
  forcePod: SpriteStrip;
  bitShield: SpriteStrip;
  bitAssault: SpriteStrip;
  enemies: Record<EnemyKind, SpriteStrip>;
  enemiesTopDown: Record<EnemyKind, SpriteStrip>;
  bossCore: SpriteStrip;
  bossCoreTopDown: SpriteStrip;
  bossTurret: SpriteStrip;
  bossTurretTopDown: SpriteStrip;
  powerUps: Record<PowerUpKind, SpriteStrip>;
  explosions: Record<ExplosionKind, SpriteStrip>;
  projectilePulse: SpriteStrip;
  projectileLaser: SpriteStrip;
  projectileMissile: SpriteStrip;
  projectileWave: SpriteStrip;
  chargeVortex: SpriteStrip;
  shieldBubble: SpriteStrip;
  enemyOrb: SpriteStrip;
  enemyMine: SpriteStrip;
  bossBeam: SpriteStrip;
  biomes: BiomeTileAtlas[];
  titleLogo: SpriteStrip;
}

function createPlaceholderStrip(
  frameWidth: number,
  frameHeight: number,
  frameCount: number,
  fillColor: string
): SpriteStrip {
  const image = document.createElement('canvas');
  image.width = frameWidth * frameCount;
  image.height = frameHeight;
  const ctx = image.getContext('2d');

  if (ctx) {
    ctx.fillStyle = fillColor;
    for (let index = 0; index < frameCount; index++) {
      const x = index * frameWidth + frameWidth * 0.2;
      const y = frameHeight * 0.2;
      ctx.fillRect(x, y, frameWidth * 0.6, frameHeight * 0.6);
    }
  }

  return {
    image,
    flash: buildWhiteSilhouette(image),
    frameWidth,
    frameHeight,
    frameCount,
    loaded: false,
  };
}

function buildWhiteSilhouette(source: HTMLCanvasElement | HTMLImageElement): HTMLCanvasElement {
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return canvas;
  }

  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

function copyImageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
  }
  return canvas;
}

function loadSpriteStrip(
  url: string,
  frameWidth: number,
  frameHeight: number,
  frameCount: number,
  fallbackColor: string
): SpriteStrip {
  const strip = createPlaceholderStrip(frameWidth, frameHeight, frameCount, fallbackColor);
  const isBrowser = typeof window !== 'undefined';

  if (!isBrowser) {
    return strip;
  }

  const img = new window.Image();
  img.decoding = 'async';
  img.onload = () => {
    const baked = copyImageToCanvas(img);
    strip.image = baked;
    strip.flash = buildWhiteSilhouette(baked);
    strip.frameWidth = Math.round(baked.width / frameCount);
    strip.frameHeight = baked.height;
    strip.loaded = true;
  };
  img.src = url;
  return strip;
}

function buildBiomePatternFromSheet(sheet: HTMLImageElement): {
  patternCanvas: HTMLCanvasElement;
  trimCanvas: HTMLCanvasElement;
} {
  const tileSize = Math.round(sheet.naturalHeight);
  const patternCanvas = document.createElement('canvas');
  patternCanvas.width = tileSize * 4;
  patternCanvas.height = tileSize * 2;
  const pCtx = patternCanvas.getContext('2d');

  if (pCtx) {
    pCtx.imageSmoothingEnabled = false;
    const topTileOrder = [0, 1, 5, 6];
    const bottomTileOrder = [1, 6, 0, 5];

    for (let col = 0; col < 4; col++) {
      const topSourceX = topTileOrder[col] * tileSize;
      const bottomSourceX = bottomTileOrder[col] * tileSize;
      pCtx.drawImage(sheet, topSourceX, 0, tileSize, tileSize, col * tileSize, 0, tileSize, tileSize);
      pCtx.drawImage(
        sheet,
        bottomSourceX,
        0,
        tileSize,
        tileSize,
        col * tileSize,
        tileSize,
        tileSize,
        tileSize
      );
    }
  }

  const trimCanvas = document.createElement('canvas');
  trimCanvas.width = tileSize;
  trimCanvas.height = tileSize;
  const tCtx = trimCanvas.getContext('2d');
  if (tCtx) {
    tCtx.imageSmoothingEnabled = false;
    tCtx.drawImage(sheet, 4 * tileSize, 0, tileSize, tileSize, 0, 0, tileSize, tileSize);
  }

  return { patternCanvas, trimCanvas };
}

function loadBiomeTileAtlas(biomeIndex: number): BiomeTileAtlas {
  const fallbackPattern = document.createElement('canvas');
  fallbackPattern.width = 48;
  fallbackPattern.height = 48;
  const fallbackTrim = document.createElement('canvas');
  fallbackTrim.width = 48;
  fallbackTrim.height = 48;

  const atlas: BiomeTileAtlas = {
    patternCanvas: fallbackPattern,
    trimCanvas: fallbackTrim,
    loaded: false,
  };

  const isBrowser = typeof window !== 'undefined';
  if (!isBrowser) {
    return atlas;
  }

  const img = new window.Image();
  img.decoding = 'async';
  img.onload = () => {
    const built = buildBiomePatternFromSheet(img);
    atlas.patternCanvas = built.patternCanvas;
    atlas.trimCanvas = built.trimCanvas;
    atlas.loaded = true;
  };
  img.src = `/assets/sprites/terrain_biome_${biomeIndex}.png`;
  return atlas;
}

export function createSpriteAtlas(): SpriteAtlas {
  return {
    ships: {
      nighthawk: loadSpriteStrip('/assets/sprites/ship_nighthawk.png', 64, 46, 5, '#a78bfa'),
      khrobear: loadSpriteStrip('/assets/sprites/ship_khrobear.png', 66, 48, 5, '#38bdf8'),
      earthcat: loadSpriteStrip('/assets/sprites/ship_earthcat.png', 64, 46, 5, '#34d399'),
      thundersaur: loadSpriteStrip('/assets/sprites/ship_thundersaur.png', 66, 48, 5, '#facc15'),
      firebird: loadSpriteStrip('/assets/sprites/ship_firebird.png', 64, 46, 5, '#f97316'),
      vanguard: loadSpriteStrip('/assets/sprites/ship_vanguard.png', 64, 46, 5, '#60a5fa'),
      valkyrie: loadSpriteStrip('/assets/sprites/ship_valkyrie.png', 64, 46, 5, '#f43f5e'),
      titan: loadSpriteStrip('/assets/sprites/ship_titan.png', 66, 48, 5, '#f59e0b'),
    },
    shipsTopDown: {
      nighthawk: loadSpriteStrip('/assets/sprites/ship_nighthawk_topdown.png', 58, 58, 5, '#a78bfa'),
      khrobear: loadSpriteStrip('/assets/sprites/ship_khrobear_topdown.png', 60, 60, 5, '#38bdf8'),
      earthcat: loadSpriteStrip('/assets/sprites/ship_earthcat_topdown.png', 58, 58, 5, '#34d399'),
      thundersaur: loadSpriteStrip('/assets/sprites/ship_thundersaur_topdown.png', 60, 60, 5, '#facc15'),
      firebird: loadSpriteStrip('/assets/sprites/ship_firebird_topdown.png', 58, 58, 5, '#f97316'),
      vanguard: loadSpriteStrip('/assets/sprites/ship_vanguard_topdown.png', 58, 58, 5, '#60a5fa'),
      valkyrie: loadSpriteStrip('/assets/sprites/ship_valkyrie_topdown.png', 58, 58, 5, '#f43f5e'),
      titan: loadSpriteStrip('/assets/sprites/ship_titan_topdown.png', 60, 60, 5, '#f59e0b'),
    },
    forcePod: loadSpriteStrip('/assets/sprites/force_pod.png', 40, 40, 4, '#f97316'),
    bitShield: loadSpriteStrip('/assets/sprites/bit_shield.png', 36, 36, 4, '#22d3ee'),
    bitAssault: loadSpriteStrip('/assets/sprites/bit_assault.png', 42, 32, 4, '#f43f5e'),
    enemies: {
      drone: loadSpriteStrip('/assets/sprites/enemy_drone.png', 44, 32, 3, '#ef4444'),
      interceptor: loadSpriteStrip('/assets/sprites/enemy_interceptor.png', 48, 32, 3, '#e879f9'),
      turret: loadSpriteStrip('/assets/sprites/enemy_turret.png', 40, 40, 4, '#64748b'),
      carrier: loadSpriteStrip('/assets/sprites/enemy_carrier.png', 72, 48, 3, '#475569'),
      bomber: loadSpriteStrip('/assets/sprites/enemy_bomber.png', 56, 44, 3, '#f97316'),
      'supply-pod': loadSpriteStrip('/assets/sprites/enemy_supply.png', 36, 36, 4, '#10b981'),
      swooper: loadSpriteStrip('/assets/sprites/enemy_swooper.png', 44, 32, 4, '#ef4444'),
      weaver: loadSpriteStrip('/assets/sprites/enemy_weaver.png', 40, 28, 4, '#84cc16'),
      lancer: loadSpriteStrip('/assets/sprites/enemy_lancer.png', 52, 28, 4, '#22d3ee'),
      'mine-layer': loadSpriteStrip('/assets/sprites/enemy_mine_layer.png', 60, 40, 4, '#f59e0b'),
      splitter: loadSpriteStrip('/assets/sprites/enemy_splitter.png', 48, 40, 4, '#f97316'),
      'splitter-shard': loadSpriteStrip('/assets/sprites/enemy_splitter_shard.png', 24, 20, 4, '#f97316'),
      sniper: loadSpriteStrip('/assets/sprites/enemy_sniper.png', 48, 36, 4, '#67e8f9'),
      'shield-bearer': loadSpriteStrip('/assets/sprites/enemy_shield_bearer.png', 56, 48, 4, '#f97316'),
      gunship: loadSpriteStrip('/assets/sprites/enemy_gunship.png', 88, 56, 4, '#f43f5e'),
    },
    enemiesTopDown: {
      drone: loadSpriteStrip('/assets/sprites/enemy_drone_topdown.png', 42, 40, 3, '#ef4444'),
      interceptor: loadSpriteStrip('/assets/sprites/enemy_interceptor_topdown.png', 44, 42, 3, '#e879f9'),
      turret: loadSpriteStrip('/assets/sprites/enemy_turret_topdown.png', 40, 42, 4, '#64748b'),
      carrier: loadSpriteStrip('/assets/sprites/enemy_carrier_topdown.png', 68, 72, 3, '#475569'),
      bomber: loadSpriteStrip('/assets/sprites/enemy_bomber_topdown.png', 52, 56, 3, '#f97316'),
      'supply-pod': loadSpriteStrip('/assets/sprites/enemy_supply_topdown.png', 36, 36, 4, '#10b981'),
      swooper: loadSpriteStrip('/assets/sprites/enemy_swooper_topdown.png', 40, 40, 4, '#ef4444'),
      weaver: loadSpriteStrip('/assets/sprites/enemy_weaver_topdown.png', 36, 36, 4, '#84cc16'),
      lancer: loadSpriteStrip('/assets/sprites/enemy_lancer_topdown.png', 34, 48, 4, '#22d3ee'),
      'mine-layer': loadSpriteStrip('/assets/sprites/enemy_mine_layer_topdown.png', 52, 52, 4, '#f59e0b'),
      splitter: loadSpriteStrip('/assets/sprites/enemy_splitter_topdown.png', 44, 44, 4, '#f97316'),
      'splitter-shard': loadSpriteStrip('/assets/sprites/enemy_splitter_shard_topdown.png', 22, 22, 4, '#f97316'),
      sniper: loadSpriteStrip('/assets/sprites/enemy_sniper_topdown.png', 40, 44, 4, '#67e8f9'),
      'shield-bearer': loadSpriteStrip('/assets/sprites/enemy_shield_bearer_topdown.png', 52, 52, 4, '#f97316'),
      gunship: loadSpriteStrip('/assets/sprites/enemy_gunship_topdown.png', 80, 88, 4, '#f43f5e'),
    },
    bossCore: loadSpriteStrip('/assets/sprites/boss_core.png', 128, 96, 4, '#64748b'),
    bossCoreTopDown: loadSpriteStrip('/assets/sprites/boss_core_topdown.png', 124, 120, 4, '#64748b'),
    bossTurret: loadSpriteStrip('/assets/sprites/boss_turret.png', 44, 40, 3, '#475569'),
    bossTurretTopDown: loadSpriteStrip('/assets/sprites/boss_turret_topdown.png', 48, 56, 3, '#475569'),
    powerUps: {
      spread: loadSpriteStrip('/assets/sprites/powerup_spread.png', 28, 28, 4, '#f59e0b'),
      laser: loadSpriteStrip('/assets/sprites/powerup_laser.png', 28, 28, 4, '#38bdf8'),
      homing: loadSpriteStrip('/assets/sprites/powerup_homing.png', 28, 28, 4, '#a855f7'),
      'force-pod': loadSpriteStrip('/assets/sprites/powerup_force-pod.png', 28, 28, 4, '#f97316'),
      speed: loadSpriteStrip('/assets/sprites/powerup_speed.png', 28, 28, 4, '#10b981'),
      shield: loadSpriteStrip('/assets/sprites/powerup_shield.png', 28, 28, 4, '#22d3ee'),
    },
    explosions: {
      'hit-spark': loadSpriteStrip('/assets/sprites/fx_hit_spark.png', 40, 40, 4, '#fde047'),
      'hit-shield': loadSpriteStrip('/assets/sprites/fx_hit_shield.png', 40, 40, 4, '#38bdf8'),
      fireball: loadSpriteStrip('/assets/sprites/fx_explosion_fireball.png', 76, 76, 6, '#f97316'),
      shrapnel: loadSpriteStrip('/assets/sprites/fx_explosion_shrapnel.png', 76, 76, 6, '#facc15'),
      shockwave: loadSpriteStrip('/assets/sprites/fx_explosion_shockwave.png', 76, 76, 6, '#fb923c'),
      'plasma-cyan': loadSpriteStrip('/assets/sprites/fx_explosion_cyan.png', 76, 76, 6, '#38bdf8'),
      'plasma-magenta': loadSpriteStrip('/assets/sprites/fx_explosion_magenta.png', 76, 76, 6, '#e879f9'),
      mega: loadSpriteStrip('/assets/sprites/fx_explosion_mega.png', 124, 124, 8, '#f97316'),
    },
    projectilePulse: loadSpriteStrip('/assets/sprites/fx_proj_pulse.png', 40, 24, 4, '#fbbf24'),
    projectileLaser: loadSpriteStrip('/assets/sprites/fx_proj_laser.png', 56, 24, 4, '#38bdf8'),
    projectileMissile: loadSpriteStrip('/assets/sprites/fx_proj_missile.png', 44, 24, 4, '#a855f7'),
    projectileWave: loadSpriteStrip('/assets/sprites/fx_proj_wave.png', 68, 56, 4, '#38bdf8'),
    chargeVortex: loadSpriteStrip('/assets/sprites/fx_charge_vortex.png', 64, 64, 4, '#38bdf8'),
    shieldBubble: loadSpriteStrip('/assets/sprites/fx_shield_bubble.png', 76, 76, 4, '#22d3ee'),
    enemyOrb: loadSpriteStrip('/assets/sprites/fx_enemy_orb.png', 32, 32, 4, '#ef4444'),
    enemyMine: loadSpriteStrip('/assets/sprites/fx_enemy_mine.png', 40, 40, 4, '#64748b'),
    bossBeam: loadSpriteStrip('/assets/sprites/fx_boss_beam.png', 96, 44, 4, '#f97316'),
    biomes: Array.from({ length: BIOME_TILESET_COUNT }, (_, index) => loadBiomeTileAtlas(index)),
    titleLogo: loadSpriteStrip('/assets/sprites/title_logo.png', 480, 151, 1, '#f59e0b'),
  };
}
