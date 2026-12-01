'use client';

import { useEffect, useRef, useState } from 'react';
import { StudioSplash } from '@/components/templates/StudioSplash';
import {
  FIXED_TIME_STEP,
  MAX_FRAME_DELTA,
  MAX_PROJECTILES,
} from '@/lib/engine/constants';
import { DifficultyScaler } from '@/lib/engine/difficultyScaler';
import { ShootEmUpSimulation } from '@/lib/engine/gameEngine';
import { ObjectPool } from '@/lib/engine/objectPool';
import { ParticleSystem } from '@/lib/engine/particleSystem';
import { ArcadeCanvasRenderer } from '@/lib/engine/renderer';
import { SpriteAnimator } from '@/lib/engine/spriteAnimator';
import { createSpriteAtlas } from '@/lib/engine/spriteAtlas';
import type {
  EnemyEntity,
  ExplosionEntity,
  ProjectileEntity,
} from '@/lib/engine/types';

export { DifficultyScaler, ParticleSystem, SpriteAnimator };

function createEmptyProjectile(): ProjectileEntity {
  return {
    active: false,
    fromPlayer: true,
    deflected: false,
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
  item.deflected = false;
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
    flight: 'cruise',
    flightA: 0,
    flightB: 0,
    turnAngle: 0,
  };
}

function resetEnemy(item: EnemyEntity): void {
  item.age = 0;
  item.hitFlashTimer = 0;
  item.muzzleFlashTimer = 0;
  item.guaranteedDrop = false;
  item.anchorSide = 'none';
  item.flight = 'cruise';
  item.flightA = 0;
  item.flightB = 0;
  item.turnAngle = 0;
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
  readonly difficultyScaler: DifficultyScaler;
  readonly particleSystem: ParticleSystem;
  readonly projectilePool: ObjectPool<ProjectileEntity>;
  readonly enemyPool: ObjectPool<EnemyEntity>;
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
    this.difficultyScaler = new DifficultyScaler();
    this.particleSystem = new ParticleSystem(768);
    this.projectilePool = new ObjectPool<ProjectileEntity>(
      160,
      MAX_PROJECTILES,
      createEmptyProjectile,
      resetProjectile
    );
    this.enemyPool = new ObjectPool<EnemyEntity>(64, 140, createEmptyEnemy, resetEnemy);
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
        explosions: this.explosionPool,
      },
      this.spriteAnimator,
      this.particleSystem,
      this.difficultyScaler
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
    this.particleSystem.updateFrameBudget(deltaSeconds);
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
  // Starts true on server and client so hydration matches; the splash itself honors `?nosplash`.
  const [splashing, setSplashing] = useState(true);

  // The engine boots only after the splash, so skip keys/taps never reach the game.
  useEffect(() => {
    if (splashing) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const engine = new GameEngine(canvas);
    engine.start();
    canvas.focus({ preventScroll: true });

    return () => {
      engine.stop();
    };
  }, [splashing]);

  return (
    <>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label="2141 arcade game canvas"
        className="fixed inset-0 block w-full h-full bg-[#060913] touch-none select-none outline-none"
      />
      {splashing && <StudioSplash onDone={() => setSplashing(false)} />}
    </>
  );
}
