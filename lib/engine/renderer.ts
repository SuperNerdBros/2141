import { getAxisLengths, getOrientationVectors } from './orientation';
import { sampleTerrainThicknessAt } from './proceduralLevel';
import type { SpriteAnimator } from './spriteAnimator';
import type { SpriteAtlas } from './spriteAtlas';
import type {
  BossEntity,
  Bounds,
  EnemyEntity,
  ExplosionEntity,
  HudSnapshot,
  ParticleEntity,
  PlayerState,
  PowerUpEntity,
  ProjectileEntity,
  ShipId,
  StageBlueprint,
  StageOrientation,
  StarEntity,
} from './types';
import { renderCanvasHud } from './ui/hudRenderer';
import { renderCanvasModalScreen } from './ui/screenRenderer';
import type { CanvasButtonHitbox, CanvasPointerState } from './ui/types';

export interface RenderSceneState {
  bounds: Bounds;
  blueprint: StageBlueprint;
  hud: HudSnapshot;
  selectedOrientation: StageOrientation;
  selectedShipId: ShipId;
  pointer: CanvasPointerState;
  hitboxes: CanvasButtonHitbox[];
  scrollDistance: number;
  elapsedTime: number;
  screenShake: number;
  stars: StarEntity[];
  player: PlayerState;
  enemies: EnemyEntity[];
  boss: BossEntity;
  projectiles: ProjectileEntity[];
  powerUps: PowerUpEntity[];
  particles: ParticleEntity[];
  explosions: ExplosionEntity[];
  bossWarningTimer: number;
  stageBannerTimer: number;
  showPlayer: boolean;
}

export class ArcadeCanvasRenderer {
  private readonly atlas: SpriteAtlas;
  private readonly animator: SpriteAnimator;
  private readonly scanlinePattern: CanvasPattern | null;
  private readonly biomePatterns: (CanvasPattern | null)[] = [null, null, null, null];

  constructor(ctx: CanvasRenderingContext2D, atlas: SpriteAtlas, animator: SpriteAnimator) {
    this.atlas = atlas;
    this.animator = animator;
    this.scanlinePattern = this.buildScanlinePattern(ctx);
  }

  renderFrame(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { width, height } = scene.bounds;
    ctx.imageSmoothingEnabled = false;
    scene.hitboxes.length = 0;

    ctx.save();
    if (scene.screenShake > 0.2) {
      const offsetX = (Math.random() - 0.5) * scene.screenShake * 2;
      const offsetY = (Math.random() - 0.5) * scene.screenShake * 2;
      ctx.translate(offsetX, offsetY);
    }

    this.drawBackdrop(ctx, scene);
    this.drawStarfield(ctx, scene);
    this.drawTerrainCorridor(ctx, scene);
    this.drawPowerUps(ctx, scene);
    this.drawEnemies(ctx, scene);
    this.drawBoss(ctx, scene);
    this.drawProjectiles(ctx, scene);

    if (scene.showPlayer) {
      this.drawPlayerAndPod(ctx, scene);
    }

    this.drawExplosions(ctx, scene);
    this.drawParticles(ctx, scene);
    this.drawStageBanner(ctx, scene);
    this.drawBossWarning(ctx, scene);
    this.drawScanlines(ctx, width, height);

    ctx.restore();

    renderCanvasHud(
      ctx,
      scene.bounds,
      scene.hud,
      scene.pointer,
      scene.hitboxes,
      this.atlas,
      scene.elapsedTime
    );
    renderCanvasModalScreen(
      ctx,
      scene.bounds,
      scene.hud,
      scene.selectedOrientation,
      scene.selectedShipId,
      scene.pointer,
      scene.hitboxes,
      this.atlas,
      scene.elapsedTime
    );
  }

  private resolveBiomePattern(
    ctx: CanvasRenderingContext2D,
    biomeIndex: number
  ): CanvasPattern | null {
    const safeIndex = biomeIndex % this.atlas.biomes.length;
    const biomeAtlas = this.atlas.biomes[safeIndex];
    if (!biomeAtlas.loaded) {
      return null;
    }

    if (!this.biomePatterns[safeIndex]) {
      this.biomePatterns[safeIndex] = ctx.createPattern(biomeAtlas.patternCanvas, 'repeat');
    }

    return this.biomePatterns[safeIndex];
  }

  private buildScanlinePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    const tile = document.createElement('canvas');
    tile.width = 4;
    tile.height = 4;
    const tileCtx = tile.getContext('2d');
    if (!tileCtx) {
      return null;
    }

    tileCtx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    tileCtx.fillRect(0, 0, 4, 1);
    return ctx.createPattern(tile, 'repeat');
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { width, height } = scene.bounds;
    const { palette } = scene.blueprint;

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, palette.backgroundTop);
    gradient.addColorStop(1, palette.backgroundBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const pulse = 0.5 + Math.sin(scene.elapsedTime * 0.6) * 0.5;
    const nebulaRadius = Math.max(width, height) * 0.55;
    const nebula = ctx.createRadialGradient(
      width * (0.3 + pulse * 0.15),
      height * 0.5,
      12,
      width * 0.5,
      height * 0.5,
      nebulaRadius
    );
    nebula.addColorStop(0, palette.nebulaTint);
    nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, width, height);
  }

  private drawStarfield(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { palette } = scene.blueprint;
    const stars = scene.stars;

    for (let index = 0; index < stars.length; index++) {
      const star = stars[index];
      const isForegroundStar = star.depth > 0.65;
      ctx.fillStyle = isForegroundStar ? palette.starPrimary : palette.starSecondary;
      ctx.globalAlpha = 0.3 + star.depth * 0.65;
      ctx.fillRect(Math.floor(star.x), Math.floor(star.y), star.size, star.size);
    }

    ctx.globalAlpha = 1;
  }

  private drawTerrainCorridor(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { blueprint, bounds, scrollDistance } = scene;
    const { orientation, palette, biomeIndex } = blueprint;
    const { alongLength, crossLength } = getAxisLengths(orientation, bounds);
    const stepSize = 24;
    const sampleSteps = Math.ceil(alongLength / stepSize) + 2;

    const isHorizontal = orientation === 'horizontal';
    const isBottomToTop = orientation === 'bottom-to-top';

    const mapPoint = (along: number, cross: number): { x: number; y: number } => {
      if (isHorizontal) {
        return { x: along, y: cross };
      }
      if (isBottomToTop) {
        return { x: cross, y: bounds.height - along };
      }
      return { x: cross, y: along };
    };

    const biomePattern = this.resolveBiomePattern(ctx, biomeIndex);
    const scrollOffset = -(scrollDistance % 192);
    const patternTranslateX = isHorizontal ? scrollOffset : 0;
    const patternTranslateY = isHorizontal
      ? 0
      : isBottomToTop
        ? -scrollOffset
        : scrollOffset;

    this.drawSingleWall(
      ctx,
      sampleSteps,
      stepSize,
      alongLength,
      crossLength,
      scrollDistance,
      blueprint,
      true,
      mapPoint,
      biomePattern,
      patternTranslateX,
      patternTranslateY
    );
    this.drawSingleWall(
      ctx,
      sampleSteps,
      stepSize,
      alongLength,
      crossLength,
      scrollDistance,
      blueprint,
      false,
      mapPoint,
      biomePattern,
      patternTranslateX,
      patternTranslateY
    );

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = palette.wallTrim;
    this.strokeWallEdge(ctx, sampleSteps, stepSize, scrollDistance, blueprint, true, crossLength, mapPoint);
    this.strokeWallEdge(ctx, sampleSteps, stepSize, scrollDistance, blueprint, false, crossLength, mapPoint);
  }

  private drawSingleWall(
    ctx: CanvasRenderingContext2D,
    sampleSteps: number,
    stepSize: number,
    alongLength: number,
    crossLength: number,
    scrollDistance: number,
    blueprint: StageBlueprint,
    isNearWall: boolean,
    mapPoint: (along: number, cross: number) => { x: number; y: number },
    biomePattern: CanvasPattern | null,
    patternOffsetX: number,
    patternOffsetY: number
  ): void {
    const outerCross = isNearWall ? 0 : crossLength;
    ctx.beginPath();

    const startOuter = mapPoint(-stepSize, outerCross);
    ctx.moveTo(startOuter.x, startOuter.y);

    for (let index = -1; index <= sampleSteps; index++) {
      const along = index * stepSize;
      const worldDistance = Math.max(0, scrollDistance + along);
      const thickness = sampleTerrainThicknessAt(blueprint, worldDistance);
      const innerCross = isNearWall ? thickness.near : crossLength - thickness.far;
      const point = mapPoint(along, innerCross);
      ctx.lineTo(point.x, point.y);
    }

    const endOuter = mapPoint(alongLength + stepSize, outerCross);
    ctx.lineTo(endOuter.x, endOuter.y);
    ctx.closePath();

    if (biomePattern) {
      ctx.save();
      ctx.clip();
      ctx.translate(patternOffsetX, patternOffsetY);
      ctx.fillStyle = biomePattern;
      ctx.fillRect(
        -patternOffsetX - 64,
        -patternOffsetY - 64,
        alongLength + crossLength + 128,
        alongLength + crossLength + 128
      );
      ctx.restore();
    } else {
      ctx.fillStyle = blueprint.palette.wallFill;
      ctx.fill();
    }

    ctx.strokeStyle = blueprint.palette.wallHighlight;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private strokeWallEdge(
    ctx: CanvasRenderingContext2D,
    sampleSteps: number,
    stepSize: number,
    scrollDistance: number,
    blueprint: StageBlueprint,
    isNearWall: boolean,
    crossLength: number,
    mapPoint: (along: number, cross: number) => { x: number; y: number }
  ): void {
    ctx.beginPath();

    for (let index = -1; index <= sampleSteps; index++) {
      const along = index * stepSize;
      const worldDistance = Math.max(0, scrollDistance + along);
      const thickness = sampleTerrainThicknessAt(blueprint, worldDistance);
      const innerCross = isNearWall ? thickness.near : crossLength - thickness.far;
      const point = mapPoint(along, innerCross);

      if (index === -1) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    }

    ctx.stroke();
  }

  private resolveTopDownRotation(orientation: StageOrientation): number {
    const isDescent = orientation === 'top-to-bottom';
    return isDescent ? Math.PI : 0;
  }

  private drawPlayerAndPod(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { player, blueprint, elapsedTime } = scene;
    const isVerticalStage = blueprint.orientation !== 'horizontal';
    const isDescent = blueprint.orientation === 'top-to-bottom';
    const vectors = getOrientationVectors(blueprint.orientation);

    const isInvulnerable = player.invulnerabilityTimer > 0;
    const blinkHidden = isInvulnerable && Math.floor(elapsedTime * 18) % 2 === 0;
    if (blinkHidden) {
      return;
    }

    if (player.hasForcePod) {
      this.drawForcePod(ctx, player, elapsedTime);
    }

    if (player.bitDrones.length > 0) {
      this.drawBitDrones(ctx, player, blueprint.orientation, elapsedTime);
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    const playerRotation = isVerticalStage
      ? this.resolveTopDownRotation(blueprint.orientation)
      : vectors.shipAngle;
    ctx.rotate(playerRotation);

    const playerStrip = isVerticalStage
      ? this.atlas.shipsTopDown[player.shipId]
      : this.atlas.ships[player.shipId];
    const isHeavyChassis = player.shipId === 'titan';
    const drawWidth = isVerticalStage ? (isHeavyChassis ? 56 : 54) : isHeavyChassis ? 58 : 56;
    const drawHeight = isVerticalStage ? (isHeavyChassis ? 56 : 54) : isHeavyChassis ? 42 : 40;
    const frameIndex = this.animator.resolvePlayerFrame(player, isDescent);
    const shouldFlashWhite = player.hitFlashTimer > 0.14;
    this.animator.drawFrame(ctx, playerStrip, frameIndex, drawWidth, drawHeight, shouldFlashWhite);

    const hasCharge = player.chargeProgress > 0.12;
    if (hasCharge) {
      const chargeOffsetX = isVerticalStage ? 0 : 26;
      const chargeOffsetY = isVerticalStage ? -26 : 0;
      const chargeSize = 18 + player.chargeProgress * 22;
      const chargeFrame = Math.min(3, Math.floor(player.chargeProgress * 4));
      ctx.save();
      ctx.translate(chargeOffsetX, chargeOffsetY);
      ctx.rotate(elapsedTime * 5.2);
      this.animator.drawFrame(
        ctx,
        this.atlas.chargeVortex,
        chargeFrame,
        chargeSize,
        chargeSize,
        false
      );
      ctx.restore();
    }

    if (player.hasShield) {
      const shieldFrame = this.animator.resolveLoopingFrame('shield-bubble', elapsedTime);
      const shieldSize = 62 + Math.sin(elapsedTime * 7) * 2;
      ctx.save();
      ctx.globalAlpha = 0.88;
      this.animator.drawFrame(
        ctx,
        this.atlas.shieldBubble,
        shieldFrame,
        shieldSize,
        shieldSize,
        false
      );
      ctx.restore();
    }

    ctx.restore();
  }

  private drawForcePod(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    elapsedTime: number
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.forcePodX, player.forcePodY);
    ctx.stroke();

    ctx.translate(player.forcePodX, player.forcePodY);
    const frameIndex = this.animator.resolveLoopingFrame('force-pod', elapsedTime);
    this.animator.drawFrame(ctx, this.atlas.forcePod, frameIndex, 30, 30, false);
    ctx.restore();
  }

  private drawBitDrones(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    orientation: StageOrientation,
    elapsedTime: number
  ): void {
    const vectors = getOrientationVectors(orientation);

    for (let index = 0; index < player.bitDrones.length; index++) {
      const drone = player.bitDrones[index];
      const isShieldBit = drone.kind === 'shield';
      const frameIndex = this.animator.resolveBitDroneFrame(drone, elapsedTime);

      ctx.save();
      ctx.strokeStyle = isShieldBit ? 'rgba(34, 211, 238, 0.28)' : 'rgba(244, 63, 94, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(drone.x, drone.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(drone.x, drone.y);
      if (isShieldBit) {
        this.animator.drawFrame(ctx, this.atlas.bitShield, frameIndex, 28, 28, false);
      } else {
        ctx.rotate(vectors.shipAngle);
        this.animator.drawFrame(ctx, this.atlas.bitAssault, frameIndex, 34, 26, false);
      }
      ctx.restore();
    }
  }

  private resolveEnemyDrawSize(
    enemy: EnemyEntity,
    orientation: StageOrientation
  ): { width: number; height: number } {
    const isVerticalStage = orientation !== 'horizontal';

    if (enemy.kind === 'drone') {
      return isVerticalStage ? { width: 42, height: 40 } : { width: 42, height: 30 };
    }
    if (enemy.kind === 'interceptor') {
      return isVerticalStage ? { width: 44, height: 42 } : { width: 46, height: 30 };
    }
    if (enemy.kind === 'turret') {
      return isVerticalStage ? { width: 40, height: 42 } : { width: 38, height: 38 };
    }
    if (enemy.kind === 'carrier') {
      return isVerticalStage ? { width: 64, height: 68 } : { width: 68, height: 46 };
    }
    if (enemy.kind === 'bomber') {
      return isVerticalStage ? { width: 50, height: 54 } : { width: 52, height: 42 };
    }
    return { width: 34, height: 34 };
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { orientation } = scene.blueprint;
    const isVerticalStage = orientation !== 'horizontal';
    const vectors = getOrientationVectors(orientation);
    const enemyRegistry = isVerticalStage ? this.atlas.enemiesTopDown : this.atlas.enemies;
    const verticalRotation = this.resolveTopDownRotation(orientation);
    const enemies = scene.enemies;

    for (let index = 0; index < enemies.length; index++) {
      const enemy = enemies[index];
      const strip = enemyRegistry[enemy.kind];
      const frameIndex = this.animator.resolveEnemyFrame(
        enemy,
        scene.player,
        scene.elapsedTime,
        orientation
      );
      const { width, height } = this.resolveEnemyDrawSize(enemy, orientation);
      const isFlashing = enemy.hitFlashTimer > 0;

      ctx.save();
      ctx.translate(enemy.x, enemy.y);

      if (isVerticalStage) {
        ctx.rotate(verticalRotation);
      } else if (enemy.kind === 'turret') {
        this.applyHorizontalTurretTransform(ctx, enemy.anchorSide, enemy.x, scene.player.x);
      } else {
        ctx.rotate(vectors.shipAngle);
      }

      this.animator.drawFrame(ctx, strip, frameIndex, width, height, isFlashing);
      ctx.restore();

      const isDamagedHeavy = enemy.maxHealth > 45 && enemy.health < enemy.maxHealth;
      if (isDamagedHeavy) {
        const barWidth = 30;
        const healthRatio = Math.max(0, enemy.health / enemy.maxHealth);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 11, barWidth, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 11, barWidth * healthRatio, 4);
      }
    }
  }

  private applyHorizontalTurretTransform(
    ctx: CanvasRenderingContext2D,
    anchorSide: EnemyEntity['anchorSide'],
    turretX: number,
    playerX: number
  ): void {
    const faceLeft = playerX < turretX;
    const flipY = anchorSide === 'near' ? -1 : 1;
    const flipX = faceLeft ? -1 : 1;
    ctx.scale(flipX, flipY);
  }

  private drawBoss(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const { boss, blueprint } = scene;
    if (!boss.active) {
      return;
    }

    const isVerticalStage = blueprint.orientation !== 'horizontal';
    const vectors = getOrientationVectors(blueprint.orientation);
    const bossRotation = isVerticalStage
      ? this.resolveTopDownRotation(blueprint.orientation)
      : vectors.shipAngle;

    if (boss.beamChargeTimer > 0) {
      this.drawBossBeamTelegraph(ctx, boss, scene.elapsedTime);
    }

    if (boss.beamActiveTimer > 0) {
      this.drawBossActiveBeam(ctx, boss, scene.bounds, scene.elapsedTime);
    }

    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 7;
    for (let index = 0; index < boss.turrets.length; index++) {
      const turret = boss.turrets[index];
      ctx.beginPath();
      ctx.moveTo(boss.x, boss.y);
      ctx.lineTo(turret.worldX, turret.worldY);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(bossRotation);
    const coreStrip = isVerticalStage ? this.atlas.bossCoreTopDown : this.atlas.bossCore;
    const coreWidth = 124;
    const coreHeight = isVerticalStage ? 120 : 92;
    const coreFrame = this.animator.resolveBossCoreFrame(boss);
    this.animator.drawFrame(ctx, coreStrip, coreFrame, coreWidth, coreHeight, boss.hitFlashTimer > 0);
    ctx.restore();

    const hasArmorTurrets = boss.turrets.some((turret) => !turret.destroyed);
    if (hasArmorTurrets) {
      const pulse = 0.5 + Math.sin(scene.elapsedTime * 6) * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.32 + pulse * 0.28})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.radius + 10, scene.elapsedTime * 1.6, scene.elapsedTime * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const turretStrip = isVerticalStage ? this.atlas.bossTurretTopDown : this.atlas.bossTurret;
    const turretWidth = isVerticalStage ? 44 : 42;
    const turretHeight = isVerticalStage ? 52 : 38;

    for (let index = 0; index < boss.turrets.length; index++) {
      const turret = boss.turrets[index];
      ctx.save();
      ctx.translate(turret.worldX, turret.worldY);
      ctx.rotate(bossRotation);

      const turretFrame = this.animator.resolveBossTurretFrame(turret);
      const shouldFlash = !turret.destroyed && turret.hitFlashTimer > 0;
      this.animator.drawFrame(ctx, turretStrip, turretFrame, turretWidth, turretHeight, shouldFlash);
      ctx.restore();
    }
  }

  private drawBossBeamTelegraph(
    ctx: CanvasRenderingContext2D,
    boss: BossEntity,
    elapsedTime: number
  ): void {
    const beamLength = 900;
    const endX = boss.x + Math.cos(boss.beamAngle) * beamLength;
    const endY = boss.y + Math.sin(boss.beamAngle) * beamLength;
    const sweepEndAngle = boss.beamAngle + boss.beamSweepRate * 0.9;
    const sweepEndX = boss.x + Math.cos(sweepEndAngle) * beamLength;
    const sweepEndY = boss.y + Math.sin(sweepEndAngle) * beamLength;

    ctx.save();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.78)';
    ctx.setLineDash([10, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    ctx.lineTo(sweepEndX, sweepEndY);
    ctx.stroke();
    ctx.setLineDash([]);

    const chargeFrame = Math.floor(elapsedTime * 14) % this.atlas.chargeVortex.frameCount;
    const vortexSize = 44 + Math.sin(elapsedTime * 20) * 6;
    ctx.translate(boss.x, boss.y);
    ctx.rotate(-elapsedTime * 6);
    this.animator.drawFrame(ctx, this.atlas.chargeVortex, chargeFrame, vortexSize, vortexSize, false);
    ctx.restore();
  }

  private drawBossActiveBeam(
    ctx: CanvasRenderingContext2D,
    boss: BossEntity,
    bounds: Bounds,
    elapsedTime: number
  ): void {
    const beamLength = Math.max(bounds.width, bounds.height) * 1.4;
    const segmentLength = 88;
    const beamHeight = 46;
    const shaftCycle = [0, 1, 3];
    const baseTick = Math.floor(elapsedTime * 16);

    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(boss.beamAngle);

    for (let distance = 24; distance < beamLength; distance += segmentLength - 6) {
      const segmentIndex = Math.floor(distance / segmentLength);
      const frameIndex = shaftCycle[(baseTick + segmentIndex) % shaftCycle.length];
      ctx.save();
      ctx.translate(distance + segmentLength / 2, 0);
      this.animator.drawFrame(ctx, this.atlas.bossBeam, frameIndex, segmentLength, beamHeight, false);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(22, 0);
    this.animator.drawFrame(ctx, this.atlas.bossBeam, 2, 74, 58, false);
    ctx.restore();
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const projectiles = scene.projectiles;

    for (let index = 0; index < projectiles.length; index++) {
      const shot = projectiles[index];
      if (!shot.active) {
        continue;
      }

      ctx.save();
      ctx.translate(shot.x, shot.y);

      const isWaveBeam = shot.kind === 'wave';
      const isLaserBeam = shot.kind === 'laser';
      const isHomingMissile = shot.kind === 'missile';
      const isSpaceMine = shot.kind === 'mine';
      const isEnemyOrb = shot.kind === 'enemy-orb' || shot.kind === 'enemy-beam';

      if (isWaveBeam) {
        const angle = Math.atan2(shot.vy, shot.vx);
        const frameIndex = this.animator.resolveLoopingFrame('proj-wave', shot.life);
        const waveWidth = Math.max(46, shot.radius * 3.1);
        const waveHeight = Math.max(38, shot.radius * 2.55);
        ctx.rotate(angle);
        this.animator.drawFrame(ctx, this.atlas.projectileWave, frameIndex, waveWidth, waveHeight, false);
      } else if (isLaserBeam) {
        const angle = Math.atan2(shot.vy, shot.vx);
        const frameIndex = this.animator.resolveLoopingFrame('proj-laser', shot.life);
        ctx.rotate(angle);
        this.animator.drawFrame(ctx, this.atlas.projectileLaser, frameIndex, 44, 18, false);
      } else if (isHomingMissile) {
        const angle = Math.atan2(shot.vy, shot.vx);
        const frameIndex = this.animator.resolveLoopingFrame('proj-missile', shot.life);
        ctx.rotate(angle);
        this.animator.drawFrame(ctx, this.atlas.projectileMissile, frameIndex, 34, 18, false);
      } else if (isSpaceMine) {
        const frameIndex = this.animator.resolveLoopingFrame('enemy-mine', shot.life);
        ctx.rotate(shot.life * 1.4);
        const mineSize = Math.max(26, shot.radius * 2.8);
        this.animator.drawFrame(ctx, this.atlas.enemyMine, frameIndex, mineSize, mineSize, false);
      } else if (isEnemyOrb) {
        const frameIndex = this.animator.resolveLoopingFrame('enemy-orb', shot.life);
        const orbSize = Math.max(18, shot.radius * 3.2);
        this.animator.drawFrame(ctx, this.atlas.enemyOrb, frameIndex, orbSize, orbSize, false);
      } else {
        const angle = Math.atan2(shot.vy, shot.vx);
        const frameIndex = this.animator.resolveLoopingFrame('proj-pulse', shot.life);
        ctx.rotate(angle);
        this.animator.drawFrame(ctx, this.atlas.projectilePulse, frameIndex, 30, 18, false);
      }

      ctx.restore();
    }
  }

  private resolveTutorialOrbLabel(kind: PowerUpEntity['kind'], hasForcePod: boolean): string {
    if (kind === 'spread') {
      return 'S · SPREAD';
    }
    if (kind === 'laser') {
      return 'L · LASER';
    }
    if (kind === 'homing') {
      return 'H · SEEKER';
    }
    if (kind === 'speed') {
      return 'V · SPEED';
    }
    if (kind === 'shield') {
      return 'B · SHIELD';
    }
    return hasForcePod ? 'F · BIT DRONE' : 'F · FORCE POD';
  }

  private drawPowerUps(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const powerUps = scene.powerUps;
    const showTutorialLabels = scene.hud.phase === 'TUTORIAL';

    for (let index = 0; index < powerUps.length; index++) {
      const item = powerUps[index];
      const strip = this.atlas.powerUps[item.kind];
      const frameIndex = this.animator.resolveLoopingFrame('powerup-orb', item.age);
      const pulse = 1 + Math.sin(item.age * 7) * 0.08;

      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.scale(pulse, pulse);
      this.animator.drawFrame(ctx, strip, frameIndex, 26, 26, false);
      ctx.restore();

      if (showTutorialLabels) {
        const label = this.resolveTutorialOrbLabel(item.kind, scene.player.hasForcePod);
        ctx.save();
        ctx.font = '700 9px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(label).width;
        const badgeWidth = textWidth + 10;
        const badgeX = item.x - badgeWidth / 2;
        const badgeY = item.y + 17;
        ctx.fillStyle = 'rgba(8, 13, 26, 0.84)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
        ctx.lineWidth = 1;
        ctx.fillRect(badgeX, badgeY, badgeWidth, 14);
        ctx.strokeRect(badgeX + 0.5, badgeY + 0.5, badgeWidth - 1, 13);
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, item.x, badgeY + 7.5);
        ctx.restore();
      }
    }
  }

  private drawExplosions(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const explosions = scene.explosions;

    for (let index = 0; index < explosions.length; index++) {
      const explosion = explosions[index];
      const isWaitingDelay = explosion.delay > 0;
      if (isWaitingDelay) {
        continue;
      }

      const strip = this.atlas.explosions[explosion.kind];
      const clipId = this.animator.getExplosionClipId(explosion.kind);
      const frameIndex = this.animator.resolveOneShotFrame(clipId, explosion.age);

      ctx.save();
      ctx.translate(explosion.x, explosion.y);
      if (explosion.rotation !== 0) {
        ctx.rotate(explosion.rotation);
      }
      this.animator.drawFrame(ctx, strip, frameIndex, explosion.size, explosion.size, false);
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const particles = scene.particles;

    for (let index = 0; index < particles.length; index++) {
      const particle = particles[index];
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.fillRect(
        particle.x - particle.size / 2,
        particle.y - particle.size / 2,
        particle.size,
        particle.size
      );
    }

    ctx.globalAlpha = 1;
  }

  private drawStageBanner(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    const shouldShowBanner = scene.stageBannerTimer > 0 && scene.showPlayer;
    if (!shouldShowBanner) {
      return;
    }

    const alpha = Math.min(1, scene.stageBannerTimer);
    const { width, height } = scene.bounds;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(7, 9, 15, 0.72)';
    ctx.fillRect(0, height * 0.4 - 30, width, 60);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `STAGE ${scene.blueprint.stageNumber} — ${scene.blueprint.palette.name.toUpperCase()}`,
      width / 2,
      height * 0.4 - 2
    );

    ctx.fillStyle = '#f59e0b';
    ctx.font = '600 12px monospace';
    ctx.fillText(
      `VECTOR: ${scene.blueprint.orientation.toUpperCase()}`,
      width / 2,
      height * 0.4 + 18
    );
    ctx.restore();
  }

  private drawBossWarning(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
    if (scene.bossWarningTimer <= 0) {
      return;
    }

    const blinkOn = Math.floor(scene.elapsedTime * 7) % 2 === 0;
    if (!blinkOn) {
      return;
    }

    const { width, height } = scene.bounds;
    ctx.save();
    ctx.fillStyle = 'rgba(127, 29, 29, 0.58)';
    ctx.fillRect(0, height * 0.42 - 26, width, 52);

    ctx.fillStyle = '#fecaca';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WARNING: ${scene.blueprint.bossName.toUpperCase()}`, width / 2, height * 0.42 + 6);
    ctx.restore();
  }

  private drawScanlines(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    if (!this.scanlinePattern) {
      return;
    }

    ctx.fillStyle = this.scanlinePattern;
    ctx.fillRect(0, 0, width, height);
  }
}
