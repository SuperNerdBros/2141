'use client';

import { useEffect, useRef } from 'react';
import {
  FIXED_TIME_STEP,
  MAX_FRAME_DELTA,
  MAX_PARTICLES,
  MAX_PROJECTILES,
} from '@/lib/engine/constants';
import { ShootEmUpSimulation } from '@/lib/engine/gameEngine';
import { ObjectPool } from '@/lib/engine/objectPool';
import { ArcadeCanvasRenderer } from '@/lib/engine/renderer';
import { SpriteAnimator } from '@/lib/engine/spriteAnimator';
import { createSpriteAtlas } from '@/lib/engine/spriteAtlas';
import type {
  EnemyEntity,
  ExplosionEntity,
  ParticleEntity,
  ProjectileEntity,
} from '@/lib/engine/types';

export { SpriteAnimator };

function createEmptyProjectile(): ProjectileEntity {
  return {
    active: false,
    fromPlayer: true,
    kind: 'pulse',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 4,
    damage: 10,
    piercing: false,
    life: 0,
    maxLife: 1,
    color: '#38bdf8',
  };
}

function resetProjectile(item: ProjectileEntity): void {
  item.active = true;
  item.life = 0;
  item.piercing = false;
}

function createEmptyEnemy(): EnemyEntity {
  return {
    id: 0,
    kind: 'drone',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 12,
    health: 20,
    maxHealth: 20,
    scoreValue: 100,
    age: 0,
    fireTimer: 1,
    muzzleFlashTimer: 0,
    phaseOffset: 0,
    anchorSide: 'none',
    hitFlashTimer: 0,
    guaranteedDrop: false,
  };
}

function resetEnemy(item: EnemyEntity): void {
  item.age = 0;
  item.hitFlashTimer = 0;
  item.muzzleFlashTimer = 0;
  item.guaranteedDrop = false;
  item.anchorSide = 'none';
}

function createEmptyParticle(): ParticleEntity {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 2,
    life: 0,
    maxLife: 0.2,
    color: '#f97316',
  };
}

function resetParticle(item: ParticleEntity): void {
  item.life = 0;
}

function createEmptyExplosion(): ExplosionEntity {
  return {
    kind: 'fireball',
    x: 0,
    y: 0,
    size: 64,
    age: 0,
    delay: 0,
    duration: 0.38,
    rotation: 0,
  };
}

function resetExplosion(item: ExplosionEntity): void {
  item.age = 0;
  item.delay = 0;
  item.rotation = 0;
}

export class GameEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly renderer: ArcadeCanvasRenderer;
  private readonly simulation: ShootEmUpSimulation;
  readonly spriteAnimator: SpriteAnimator;
  readonly projectilePool: ObjectPool<ProjectileEntity>;
  readonly enemyPool: ObjectPool<EnemyEntity>;
  readonly particlePool: ObjectPool<ParticleEntity>;
  readonly explosionPool: ObjectPool<ExplosionEntity>;

  private animationFrameId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;

  constructor(canvas: HTMLCanvasElement) {
    const context =
      canvas.getContext('2d', { alpha: false, desynchronized: true }) ||
      canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to initialize 2D canvas context');
    }

    this.ctx = context;
    this.spriteAnimator = new SpriteAnimator();
    this.projectilePool = new ObjectPool<ProjectileEntity>(
      160,
      MAX_PROJECTILES,
      createEmptyProjectile,
      resetProjectile
    );
    this.enemyPool = new ObjectPool<EnemyEntity>(64, 140, createEmptyEnemy, resetEnemy);
    this.particlePool = new ObjectPool<ParticleEntity>(
      140,
      MAX_PARTICLES,
      createEmptyParticle,
      resetParticle
    );
    this.explosionPool = new ObjectPool<ExplosionEntity>(
      48,
      110,
      createEmptyExplosion,
      resetExplosion
    );

    this.renderer = new ArcadeCanvasRenderer(this.ctx, createSpriteAtlas(), this.spriteAnimator);
    this.simulation = new ShootEmUpSimulation(
      canvas,
      this.ctx,
      {
        projectiles: this.projectilePool,
        enemies: this.enemyPool,
        particles: this.particlePool,
        explosions: this.explosionPool,
      },
      this.spriteAnimator
    );
  }

  start(): void {
    this.simulation.attachListeners();
    this.render();
    this.lastTimestamp = performance.now();
    this.animationFrameId = window.requestAnimationFrame(this.frameLoop);
  }

  stop(): void {
    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.simulation.detachListeners();
  }

  update(deltaSeconds: number): void {
    this.accumulator += deltaSeconds;
    while (this.accumulator >= FIXED_TIME_STEP) {
      this.simulation.step(FIXED_TIME_STEP);
      this.accumulator -= FIXED_TIME_STEP;
    }
  }

  render(): void {
    const scene = this.simulation.buildRenderScene();
    this.renderer.renderFrame(this.ctx, scene);
    this.simulation.syncCursor();
  }

  private readonly frameLoop = (timestamp: number): void => {
    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const clampedDelta = Math.min(MAX_FRAME_DELTA, Math.max(0, rawDelta));

    this.update(clampedDelta);
    this.render();

    this.animationFrameId = window.requestAnimationFrame(this.frameLoop);
  };
}

export function ArcadeShell() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const engine = new GameEngine(canvas);
    engine.start();

    return () => {
      engine.stop();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="2141 arcade game canvas"
      className="fixed inset-0 block w-full h-full bg-[#060913] touch-none select-none"
    />
  );
}
