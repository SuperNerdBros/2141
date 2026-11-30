import type { Bounds } from './types';

export enum ParticleLayer {
  Background = 0,
  Foreground = 1,
}

enum ParticleShape {
  Pixel = 0,
  Streak = 1,
  Shard = 2,
  Glow = 3,
}

enum ParticlePriority {
  Ambient = 0,
  Trail = 1,
  Impact = 2,
}

const DEFAULT_PARTICLE_CAPACITY = 768;
const MAX_PALETTE_ENTRIES = 64;
const TARGET_FRAME_BUDGET = 1 / 48;

export class ParticleSystem {
  private readonly capacity: number;
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly size: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly drag: Float32Array;
  private readonly angle: Float32Array;
  private readonly spin: Float32Array;
  private readonly colorIndex: Uint8Array;
  private readonly shape: Uint8Array;
  private readonly layer: Uint8Array;
  private readonly priority: Uint8Array;

  private readonly palette: string[] = [];
  private readonly colorLookup = new Map<string, number>();

  private activeCount = 0;
  private frameLoadScale = 1;
  private ambientAccumulator = 0;

  constructor(capacity = DEFAULT_PARTICLE_CAPACITY) {
    this.capacity = capacity;
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.angle = new Float32Array(capacity);
    this.spin = new Float32Array(capacity);
    this.colorIndex = new Uint8Array(capacity);
    this.shape = new Uint8Array(capacity);
    this.layer = new Uint8Array(capacity);
    this.priority = new Uint8Array(capacity);

    this.registerColor('#ffffff');
    this.registerColor('#38bdf8');
    this.registerColor('#f59e0b');
    this.registerColor('#facc15');
    this.registerColor('#f97316');
    this.registerColor('#fb7185');
    this.registerColor('#f43f5e');
    this.registerColor('#22d3ee');
    this.registerColor('#a855f7');
    this.registerColor('#94a3b8');
    this.registerColor('#cbd5e1');
  }

  getActiveCount(): number {
    return this.activeCount;
  }

  clear(): void {
    this.activeCount = 0;
    this.ambientAccumulator = 0;
  }

  updateFrameBudget(frameDeltaSeconds: number): void {
    const isUnderFramePressure = frameDeltaSeconds > TARGET_FRAME_BUDGET;
    const targetScale = isUnderFramePressure
      ? Math.max(0.35, TARGET_FRAME_BUDGET / frameDeltaSeconds)
      : 1;
    this.frameLoadScale += (targetScale - this.frameLoadScale) * 0.15;
  }

  update(dt: number, bounds: Bounds): void {
    const cullMargin = 48;
    const minX = -cullMargin;
    const maxX = bounds.width + cullMargin;
    const minY = -cullMargin;
    const maxY = bounds.height + cullMargin;

    let index = this.activeCount - 1;
    while (index >= 0) {
      const remaining = this.life[index] - dt;
      if (remaining <= 0) {
        this.swapRemove(index);
        index--;
        continue;
      }

      this.life[index] = remaining;
      const nextX = this.x[index] + this.vx[index] * dt;
      const nextY = this.y[index] + this.vy[index] * dt;
      this.x[index] = nextX;
      this.y[index] = nextY;

      const damping = this.drag[index];
      if (damping < 1) {
        const frameFactor = Math.pow(damping, dt * 60);
        this.vx[index] *= frameFactor;
        this.vy[index] *= frameFactor;
      }

      const angularVelocity = this.spin[index];
      if (angularVelocity !== 0) {
        this.angle[index] += angularVelocity * dt;
      }

      const isOutOfBounds = nextX < minX || nextX > maxX || nextY < minY || nextY > maxY;
      if (isOutOfBounds) {
        this.swapRemove(index);
      }

      index--;
    }
  }

  emitWeaponImpact(
    x: number,
    y: number,
    incomingVx: number,
    incomingVy: number,
    color: string,
    intensity = 1
  ): void {
    const colorId = this.registerColor(color);
    const whiteId = this.registerColor('#ffffff');
    const incomingSpeed = Math.hypot(incomingVx, incomingVy);
    const baseAngle =
      incomingSpeed > 1
        ? Math.atan2(-incomingVy, -incomingVx)
        : Math.random() * Math.PI * 2;

    const scaledSparks = Math.max(2, Math.round(4 * intensity * this.frameLoadScale));
    for (let slot = 0; slot < scaledSparks; slot++) {
      const spread = (Math.random() - 0.5) * 1.65;
      const angle = baseAngle + spread;
      const speed = (110 + Math.random() * 195) * (0.75 + intensity * 0.25);
      const maxLife = 0.12 + Math.random() * 0.16;
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        1.8 + Math.random() * 1.4,
        maxLife,
        0.9,
        angle,
        0,
        slot === 0 ? whiteId : colorId,
        ParticleShape.Streak,
        ParticleLayer.Foreground,
        ParticlePriority.Impact
      );
    }

    const coreFlashCount = Math.max(1, Math.round(2 * intensity * this.frameLoadScale));
    for (let slot = 0; slot < coreFlashCount; slot++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 28 + Math.random() * 68;
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        3.2 + intensity * 1.4,
        0.1 + Math.random() * 0.08,
        0.86,
        0,
        0,
        slot === 0 ? whiteId : colorId,
        ParticleShape.Glow,
        ParticleLayer.Foreground,
        ParticlePriority.Impact
      );
    }
  }

  emitEngineTrail(
    x: number,
    y: number,
    exhaustDirX: number,
    exhaustDirY: number,
    primaryColor: string,
    coreColor: string,
    speed: number,
    jitter = 2.5,
    size = 3
  ): void {
    const shouldSkipForBudget = this.frameLoadScale < 0.7 && Math.random() > this.frameLoadScale;
    if (shouldSkipForBudget) {
      return;
    }

    const primaryId = this.registerColor(primaryColor);
    const coreId = this.registerColor(coreColor);
    const perpX = -exhaustDirY;
    const perpY = exhaustDirX;
    const lateral = (Math.random() - 0.5) * jitter * 2;
    const spawnX = x + perpX * lateral;
    const spawnY = y + perpY * lateral;
    const velocityVariance = 0.75 + Math.random() * 0.5;
    const drift = (Math.random() - 0.5) * 26;

    this.spawnParticle(
      spawnX,
      spawnY,
      exhaustDirX * speed * velocityVariance + perpX * drift,
      exhaustDirY * speed * velocityVariance + perpY * drift,
      size * (0.8 + Math.random() * 0.45),
      0.13 + Math.random() * 0.12,
      0.92,
      0,
      0,
      Math.random() < 0.35 ? coreId : primaryId,
      ParticleShape.Glow,
      ParticleLayer.Background,
      ParticlePriority.Trail
    );
  }

  seedAmbientDebris(
    bounds: Bounds,
    scrollX: number,
    scrollY: number,
    primaryColor: string,
    trimColor: string,
    baseSpeed: number
  ): void {
    const seedCount = 26;
    for (let index = 0; index < seedCount; index++) {
      this.spawnAmbientMote(
        Math.random() * bounds.width,
        Math.random() * bounds.height,
        scrollX,
        scrollY,
        primaryColor,
        trimColor,
        baseSpeed
      );
    }
  }

  emitAmbientDebris(
    dt: number,
    bounds: Bounds,
    scrollX: number,
    scrollY: number,
    primaryColor: string,
    trimColor: string,
    baseSpeed: number
  ): void {
    const spawnRate = 11 * this.frameLoadScale;
    this.ambientAccumulator += dt * spawnRate;

    while (this.ambientAccumulator >= 1) {
      this.ambientAccumulator -= 1;
      const edgePoint = this.pickLeadingScrollEdgePoint(bounds, scrollX, scrollY);
      this.spawnAmbientMote(
        edgePoint.x,
        edgePoint.y,
        scrollX,
        scrollY,
        primaryColor,
        trimColor,
        baseSpeed
      );
    }
  }

  emitDebrisBurst(
    x: number,
    y: number,
    primaryColor: string,
    trimColor: string,
    count: number,
    radiusScale = 1
  ): void {
    const primaryId = this.registerColor(primaryColor);
    const trimId = this.registerColor(trimColor);
    const whiteId = this.registerColor('#ffffff');
    const adjustedCount = Math.max(3, Math.round(count * this.frameLoadScale));

    for (let index = 0; index < adjustedCount; index++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (50 + Math.random() * 210) * radiusScale;
      const maxLife = 0.24 + Math.random() * 0.42;
      const isShard = index % 3 === 0;
      const isStreak = index % 3 === 1;
      const chosenShape = isShard
        ? ParticleShape.Shard
        : isStreak
          ? ParticleShape.Streak
          : ParticleShape.Pixel;
      const chosenColor =
        index === 0 ? whiteId : isShard ? trimId : primaryId;

      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        (isShard ? 3.8 : 2.6) + Math.random() * 2.4 * radiusScale,
        maxLife,
        isShard ? 0.96 : 0.93,
        angle,
        isShard ? (Math.random() - 0.5) * 14 : 0,
        chosenColor,
        chosenShape,
        ParticleLayer.Foreground,
        ParticlePriority.Impact
      );
    }
  }

  renderLayer(ctx: CanvasRenderingContext2D, targetLayer: ParticleLayer): void {
    if (this.activeCount === 0) {
      return;
    }

    let lastFill = '';
    let lastStroke = '';
    ctx.lineCap = 'square';

    for (let index = 0; index < this.activeCount; index++) {
      if (this.layer[index] !== targetLayer) {
        continue;
      }

      const lifeRatio = this.life[index] / this.maxLife[index];
      const clampedAlpha = lifeRatio > 1 ? 1 : lifeRatio < 0 ? 0 : lifeRatio;
      const color = this.palette[this.colorIndex[index]];
      const px = this.x[index];
      const py = this.y[index];
      const particleSize = this.size[index];
      const particleShape = this.shape[index];

      if (particleShape === ParticleShape.Streak) {
        if (lastStroke !== color) {
          ctx.strokeStyle = color;
          lastStroke = color;
        }
        const tailScale = 0.032 + clampedAlpha * 0.024;
        ctx.globalAlpha = clampedAlpha;
        ctx.lineWidth = Math.max(1.2, particleSize * 0.7);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - this.vx[index] * tailScale, py - this.vy[index] * tailScale);
        ctx.stroke();
        continue;
      }

      if (lastFill !== color) {
        ctx.fillStyle = color;
        lastFill = color;
      }

      if (particleShape === ParticleShape.Shard) {
        const halfW = particleSize * 0.72;
        const halfH = particleSize * 0.42;
        const cos = Math.cos(this.angle[index]);
        const sin = Math.sin(this.angle[index]);
        const rx = cos * halfW;
        const ry = sin * halfW;
        const ux = -sin * halfH;
        const uy = cos * halfH;

        ctx.globalAlpha = clampedAlpha * 0.92;
        ctx.beginPath();
        ctx.moveTo(px - rx - ux, py - ry - uy);
        ctx.lineTo(px + rx - ux, py + ry - uy);
        ctx.lineTo(px + rx + ux, py + ry + uy);
        ctx.lineTo(px - rx + ux, py - ry + uy);
        ctx.closePath();
        ctx.fill();
        continue;
      }

      if (particleShape === ParticleShape.Glow) {
        const haloSize = particleSize * (1.2 + (1 - clampedAlpha) * 0.5);
        ctx.globalAlpha = clampedAlpha * 0.42;
        ctx.fillRect(px - haloSize * 0.5, py - haloSize * 0.5, haloSize, haloSize);

        const coreSize = particleSize * 0.65;
        ctx.globalAlpha = clampedAlpha;
        ctx.fillRect(px - coreSize * 0.5, py - coreSize * 0.5, coreSize, coreSize);
        continue;
      }

      ctx.globalAlpha = clampedAlpha;
      ctx.fillRect(px - particleSize * 0.5, py - particleSize * 0.5, particleSize, particleSize);
    }

    ctx.globalAlpha = 1;
  }

  private spawnAmbientMote(
    x: number,
    y: number,
    scrollX: number,
    scrollY: number,
    primaryColor: string,
    trimColor: string,
    baseSpeed: number
  ): void {
    const depth = 0.35 + Math.random() * 0.85;
    const speed = baseSpeed * (0.45 + depth * 0.95);
    const perpX = -scrollY;
    const perpY = scrollX;
    const sway = (Math.random() - 0.5) * 18;
    const isMetallicShard = Math.random() < 0.28;
    const chosenColor = isMetallicShard
      ? this.registerColor(trimColor)
      : this.registerColor(primaryColor);

    this.spawnParticle(
      x,
      y,
      scrollX * speed + perpX * sway,
      scrollY * speed + perpY * sway,
      isMetallicShard ? 2.4 + depth * 1.4 : 1.5 + depth * 1.2,
      2.6 + Math.random() * 2.8,
      1,
      Math.random() * Math.PI * 2,
      isMetallicShard ? (Math.random() - 0.5) * 3.5 : 0,
      chosenColor,
      isMetallicShard ? ParticleShape.Shard : ParticleShape.Pixel,
      ParticleLayer.Background,
      ParticlePriority.Ambient
    );
  }

  private pickLeadingScrollEdgePoint(
    bounds: Bounds,
    scrollX: number,
    scrollY: number
  ): { x: number; y: number } {
    const hasHorizontalScroll = Math.abs(scrollX) > 0.1;
    const hasVerticalScroll = Math.abs(scrollY) > 0.1;

    if (hasHorizontalScroll && hasVerticalScroll) {
      const spawnOnVerticalEdge = Math.random() < 0.5;
      if (spawnOnVerticalEdge) {
        return {
          x: scrollX < 0 ? bounds.width + 12 : -12,
          y: Math.random() * bounds.height,
        };
      }
      return {
        x: Math.random() * bounds.width,
        y: scrollY < 0 ? bounds.height + 12 : -12,
      };
    }

    if (hasHorizontalScroll) {
      return {
        x: scrollX < 0 ? bounds.width + 12 : -12,
        y: Math.random() * bounds.height,
      };
    }

    return {
      x: Math.random() * bounds.width,
      y: scrollY < 0 ? bounds.height + 12 : -12,
    };
  }

  private registerColor(color: string): number {
    const existing = this.colorLookup.get(color);
    if (existing !== undefined) {
      return existing;
    }

    if (this.palette.length >= MAX_PALETTE_ENTRIES) {
      return 0;
    }

    const nextIndex = this.palette.length;
    this.palette.push(color);
    this.colorLookup.set(color, nextIndex);
    return nextIndex;
  }

  private allocateSlot(priority: ParticlePriority): number {
    if (this.activeCount < this.capacity) {
      const slot = this.activeCount;
      this.activeCount++;
      return slot;
    }

    if (priority === ParticlePriority.Ambient) {
      return -1;
    }

    const maxScan = Math.min(this.activeCount, 48);
    for (let index = 0; index < maxScan; index++) {
      if (this.priority[index] < priority) {
        return index;
      }
    }

    return -1;
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    drag: number,
    angle: number,
    spin: number,
    colorIndex: number,
    shape: ParticleShape,
    layer: ParticleLayer,
    priority: ParticlePriority
  ): void {
    const slot = this.allocateSlot(priority);
    if (slot < 0) {
      return;
    }

    this.x[slot] = x;
    this.y[slot] = y;
    this.vx[slot] = vx;
    this.vy[slot] = vy;
    this.size[slot] = size;
    this.life[slot] = maxLife;
    this.maxLife[slot] = maxLife;
    this.drag[slot] = drag;
    this.angle[slot] = angle;
    this.spin[slot] = spin;
    this.colorIndex[slot] = colorIndex;
    this.shape[slot] = shape;
    this.layer[slot] = layer;
    this.priority[slot] = priority;
  }

  private swapRemove(index: number): void {
    const lastIndex = this.activeCount - 1;
    if (index !== lastIndex) {
      this.x[index] = this.x[lastIndex];
      this.y[index] = this.y[lastIndex];
      this.vx[index] = this.vx[lastIndex];
      this.vy[index] = this.vy[lastIndex];
      this.size[index] = this.size[lastIndex];
      this.life[index] = this.life[lastIndex];
      this.maxLife[index] = this.maxLife[lastIndex];
      this.drag[index] = this.drag[lastIndex];
      this.angle[index] = this.angle[lastIndex];
      this.spin[index] = this.spin[lastIndex];
      this.colorIndex[index] = this.colorIndex[lastIndex];
      this.shape[index] = this.shape[lastIndex];
      this.layer[index] = this.layer[lastIndex];
      this.priority[index] = this.priority[lastIndex];
    }
    this.activeCount = lastIndex;
  }
}
