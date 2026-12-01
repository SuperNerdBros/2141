import { getOrientationVectors, isSideScrollOrientation } from './orientation';
import type { SpriteStrip } from './spriteAtlas';
import type {
  BitDroneEntity,
  BossEntity,
  BossTurret,
  EnemyEntity,
  ExplosionKind,
  PlayerState,
  StageOrientation,
} from './types';

export interface SpriteAnimationClip {
  frameCount: number;
  frameRate: number;
  loop: boolean;
}

const DEFAULT_ANIMATION_CLIPS: Record<string, SpriteAnimationClip> = {
  'player-idle': { frameCount: 5, frameRate: 0, loop: false },
  'force-pod': { frameCount: 4, frameRate: 10, loop: true },
  'bit-shield': { frameCount: 4, frameRate: 10, loop: true },
  'bit-assault': { frameCount: 4, frameRate: 12, loop: true },
  'enemy-drone': { frameCount: 3, frameRate: 10, loop: true },
  'enemy-interceptor': { frameCount: 3, frameRate: 12, loop: true },
  'enemy-turret': { frameCount: 4, frameRate: 0, loop: false },
  'enemy-carrier': { frameCount: 3, frameRate: 3.5, loop: true },
  'enemy-bomber': { frameCount: 3, frameRate: 4, loop: true },
  'enemy-supply-pod': { frameCount: 4, frameRate: 7, loop: true },
  'enemy-swooper': { frameCount: 4, frameRate: 12, loop: true },
  'enemy-weaver': { frameCount: 4, frameRate: 9, loop: true },
  'enemy-lancer': { frameCount: 4, frameRate: 10, loop: true },
  'enemy-mine-layer': { frameCount: 4, frameRate: 6, loop: true },
  'enemy-splitter': { frameCount: 4, frameRate: 6, loop: true },
  'enemy-splitter-shard': { frameCount: 4, frameRate: 12, loop: true },
  'enemy-sniper': { frameCount: 4, frameRate: 5, loop: true },
  'enemy-shield-bearer': { frameCount: 4, frameRate: 7, loop: true },
  'enemy-gunship': { frameCount: 4, frameRate: 5, loop: true },
  'powerup-orb': { frameCount: 4, frameRate: 8, loop: true },
  'proj-pulse': { frameCount: 4, frameRate: 14, loop: true },
  'proj-laser': { frameCount: 4, frameRate: 16, loop: true },
  'proj-missile': { frameCount: 4, frameRate: 14, loop: true },
  'proj-wave': { frameCount: 4, frameRate: 14, loop: true },
  'shield-bubble': { frameCount: 4, frameRate: 10, loop: true },
  'enemy-orb': { frameCount: 4, frameRate: 12, loop: true },
  'enemy-mine': { frameCount: 4, frameRate: 6, loop: true },
  'boss-beam': { frameCount: 4, frameRate: 16, loop: true },
  'fx-hit-spark': { frameCount: 4, frameRate: 22, loop: false },
  'fx-hit-shield': { frameCount: 4, frameRate: 20, loop: false },
  'fx-fireball': { frameCount: 6, frameRate: 16, loop: false },
  'fx-shrapnel': { frameCount: 6, frameRate: 18, loop: false },
  'fx-shockwave': { frameCount: 6, frameRate: 16, loop: false },
  'fx-plasma-cyan': { frameCount: 6, frameRate: 16, loop: false },
  'fx-plasma-magenta': { frameCount: 6, frameRate: 16, loop: false },
  'fx-mega': { frameCount: 8, frameRate: 13, loop: false },
};

export class SpriteAnimator {
  private readonly clips: Map<string, SpriteAnimationClip>;

  constructor() {
    this.clips = new Map<string, SpriteAnimationClip>(Object.entries(DEFAULT_ANIMATION_CLIPS));
  }

  registerClip(clipId: string, clip: SpriteAnimationClip): void {
    this.clips.set(clipId, clip);
  }

  getExplosionClipId(kind: ExplosionKind): string {
    return `fx-${kind}`;
  }

  getClipDuration(clipId: string): number {
    const clip = this.clips.get(clipId);
    if (!clip || clip.frameRate <= 0) {
      return 0.35;
    }

    return clip.frameCount / clip.frameRate;
  }

  resolveLoopingFrame(clipId: string, elapsedTime: number, phaseOffset = 0): number {
    const clip = this.clips.get(clipId);
    if (!clip || clip.frameCount <= 1 || clip.frameRate <= 0) {
      return 0;
    }

    const totalFrames = Math.floor((elapsedTime + phaseOffset) * clip.frameRate);
    return Math.abs(totalFrames) % clip.frameCount;
  }

  resolveOneShotFrame(clipId: string, age: number): number {
    const clip = this.clips.get(clipId);
    if (!clip || clip.frameCount <= 1 || clip.frameRate <= 0) {
      return 0;
    }

    const rawFrame = Math.floor(Math.max(0, age) * clip.frameRate);
    return Math.min(clip.frameCount - 1, rawFrame);
  }

  isOneShotComplete(clipId: string, age: number): boolean {
    const duration = this.getClipDuration(clipId);
    return age >= duration;
  }

  resolvePlayerFrame(player: PlayerState, invertBankForDescent: boolean): number {
    const isDamaged = player.hitFlashTimer > 0;
    if (isDamaged) {
      return 4;
    }

    const isFiringCentered = player.muzzleFlashTimer > 0 && Math.abs(player.bankAxis) < 0.35;
    if (isFiringCentered) {
      return 3;
    }

    const effectiveBank = invertBankForDescent ? -player.bankAxis : player.bankAxis;
    if (effectiveBank < -0.25) {
      return 1;
    }
    if (effectiveBank > 0.25) {
      return 2;
    }
    return 0;
  }

  resolveBitDroneFrame(drone: BitDroneEntity, elapsedTime: number): number {
    if (drone.kind === 'shield') {
      return this.resolveLoopingFrame('bit-shield', elapsedTime, drone.slot * 0.35);
    }

    if (drone.muzzleFlashTimer > 0.08) {
      return 2;
    }
    if (drone.muzzleFlashTimer > 0.03) {
      return 1;
    }
    if (drone.muzzleFlashTimer > 0) {
      return 3;
    }
    return 0;
  }

  resolveEnemyFrame(
    enemy: EnemyEntity,
    player: PlayerState,
    elapsedTime: number,
    orientation: StageOrientation
  ): number {
    const isSideScroll = isSideScrollOrientation(orientation);

    if (enemy.kind === 'turret') {
      if (enemy.muzzleFlashTimer > 0) {
        return 3;
      }

      if (!isSideScroll) {
        const vectors = getOrientationVectors(orientation);
        const crossDelta =
          (player.x - enemy.x) * vectors.cross.x + (player.y - enemy.y) * vectors.cross.y;
        const isInvertedTopDown = orientation === 'top-to-bottom';
        const orientedDelta = isInvertedTopDown ? -crossDelta : crossDelta;
        return orientedDelta < -45 ? 0 : orientedDelta > 45 ? 2 : 1;
      }

      const deltaY = player.y - enemy.y;
      return deltaY < -45 ? 0 : deltaY > 45 ? 2 : 1;
    }

    if (enemy.kind === 'drone' || enemy.kind === 'interceptor') {
      return this.resolveLoopingFrame(`enemy-${enemy.kind}`, elapsedTime, enemy.phaseOffset);
    }

    return this.resolveLoopingFrame(`enemy-${enemy.kind}`, enemy.age);
  }

  resolveBossCoreFrame(boss: BossEntity): number {
    if (boss.beamActiveTimer > 0) {
      return 2;
    }
    if (boss.beamChargeTimer > 0) {
      return boss.beamChargeTimer < 0.35 ? 2 : 1;
    }
    if (boss.phase === 3) {
      return 3;
    }
    if (boss.phase === 2) {
      return 1;
    }
    return 0;
  }

  resolveBossTurretFrame(turret: BossTurret): number {
    if (turret.destroyed) {
      return 2;
    }
    if (turret.muzzleFlashTimer > 0) {
      return 1;
    }
    return 0;
  }

  drawFrame(
    ctx: CanvasRenderingContext2D,
    strip: SpriteStrip,
    frameIndex: number,
    drawWidth: number,
    drawHeight: number,
    useFlash: boolean
  ): void {
    const clampedFrame = Math.max(0, Math.min(strip.frameCount - 1, frameIndex));
    const source = useFlash ? strip.flash : strip.image;
    const sourceX = clampedFrame * strip.frameWidth;

    ctx.drawImage(
      source,
      sourceX,
      0,
      strip.frameWidth,
      strip.frameHeight,
      -drawWidth / 2,
      -drawHeight / 2,
      drawWidth,
      drawHeight
    );
  }
}
