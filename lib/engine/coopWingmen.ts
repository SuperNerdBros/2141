import {
  BARREL_ROLL_COOLDOWN,
  BARREL_ROLL_DURATION,
  PLAYER_HITBOX_RADIUS,
  SHIP_SPECS,
} from './constants';
import { getOrientationVectors, isSideScrollOrientation } from './orientation';
import type {
  Bounds,
  EnemyEntity,
  PlayerState,
  PowerUpEntity,
  PowerUpKind,
  ProjectileEntity,
  ShipId,
  StageOrientation,
} from './types';

export const MAX_COOP_PLAYERS = 4;

export const WINGMAN_ACCENT_COLORS = ['#38bdf8', '#f59e0b', '#34d399', '#c084fc'] as const;

export interface WingmanInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly firing: boolean;
  readonly barrelRoll: boolean;
  readonly waveCannon: boolean;
  readonly togglePod: boolean;
}

export interface WingmanRenderState {
  readonly id: string;
  readonly slot: number;
  readonly callsign: string;
  readonly accentColor: string;
  readonly state: PlayerState;
}

export interface WingmanEntity extends WingmanRenderState {
  input: WingmanInput;
  prevRollPressed: boolean;
  prevPodPressed: boolean;
}

export interface CoopRosterEntry {
  readonly id: string;
  readonly slot: number;
  readonly callsign: string;
  readonly shipId: ShipId;
  readonly accentColor: string;
  readonly lives: number;
  readonly maxLives: number;
  readonly isHost: boolean;
  readonly isLocal: boolean;
}

export const EMPTY_WINGMAN_INPUT: WingmanInput = {
  moveX: 0,
  moveY: 0,
  firing: false,
  barrelRoll: false,
  waveCannon: false,
  togglePod: false,
};

export interface WingmanCallbacks {
  spawnProjectile: (
    config: Omit<ProjectileEntity, 'active' | 'life' | 'deflected'> & { deflected?: boolean }
  ) => void;
  onWingmanHit: (x: number, y: number, shielded: boolean, fatal: boolean) => void;
  onWingmanPickup: (wingman: WingmanEntity, kind: PowerUpKind) => void;
  onDeflectProjectile: (shot: ProjectileEntity) => void;
}

export function resolveWingmanSpawnPoint(
  bounds: Bounds,
  orientation: StageOrientation,
  slot: number
): { x: number; y: number } {
  const offsetIndex = slot - 1;
  const spread = (offsetIndex - 1) * 46;
  if (isSideScrollOrientation(orientation)) {
    const startX = orientation === 'right-to-left' ? bounds.width * 0.8 : bounds.width * 0.2;
    return {
      x: startX,
      y: Math.max(64, Math.min(bounds.height - 64, bounds.height * 0.5 + spread)),
    };
  }
  const startY = orientation === 'top-to-bottom' ? bounds.height * 0.2 : bounds.height * 0.8;
  return {
    x: Math.max(64, Math.min(bounds.width - 64, bounds.width * 0.5 + spread)),
    y: startY,
  };
}

export function createWingmanEntity(
  id: string,
  slot: number,
  shipId: ShipId,
  callsign: string,
  bounds: Bounds,
  orientation: StageOrientation
): WingmanEntity {
  const spec = SHIP_SPECS[shipId] ?? SHIP_SPECS.viper;
  const spawn = resolveWingmanSpawnPoint(bounds, orientation, slot);
  const accentColor = WINGMAN_ACCENT_COLORS[slot % WINGMAN_ACCENT_COLORS.length];

  const state: PlayerState = {
    shipId: spec.id,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    bankAxis: 0,
    muzzleFlashTimer: 0,
    radius: PLAYER_HITBOX_RADIUS,
    lives: spec.startingLives,
    maxLives: Math.max(4, spec.startingLives),
    hasShield: true,
    weapon: spec.startingWeapon,
    weaponLevel: 1,
    speedLevel: 1,
    fireCooldown: 0,
    chargeProgress: 0,
    isCharging: false,
    invulnerabilityTimer: 2.0,
    hitFlashTimer: 0,
    thrusterPhase: slot * 1.4,
    barrelRollTimer: 0,
    barrelRollCooldown: 0,
    barrelRollDirection: 1,
    hasForcePod: false,
    forcePodAttached: true,
    forcePodX: spawn.x + 28,
    forcePodY: spawn.y,
    forcePodAngle: 0,
    bitDrones: [],
  };

  return {
    id,
    slot,
    callsign: callsign || `P${slot + 1}`,
    accentColor,
    state,
    input: { ...EMPTY_WINGMAN_INPUT },
    prevRollPressed: false,
    prevPodPressed: false,
  };
}

export function stepWingman(
  wingman: WingmanEntity,
  dt: number,
  bounds: Bounds,
  orientation: StageOrientation,
  spawnProjectile: WingmanCallbacks['spawnProjectile']
): void {
  const player = wingman.state;
  const isDead = player.lives <= 0;
  if (isDead) return;

  const spec = SHIP_SPECS[player.shipId] ?? SHIP_SPECS.viper;
  const input = wingman.input;

  player.thrusterPhase += dt * 16;
  player.invulnerabilityTimer = Math.max(0, player.invulnerabilityTimer - dt);
  player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  player.muzzleFlashTimer = Math.max(0, player.muzzleFlashTimer - dt);
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.barrelRollTimer = Math.max(0, player.barrelRollTimer - dt);
  player.barrelRollCooldown = Math.max(0, player.barrelRollCooldown - dt);

  const clampedX = Math.max(-1, Math.min(1, input.moveX));
  const clampedY = Math.max(-1, Math.min(1, input.moveY));
  const speed = (280 + (player.speedLevel - 1) * 32) * spec.speedMultiplier;

  player.vx = clampedX * speed;
  player.vy = clampedY * speed;
  player.x = Math.max(28, Math.min(bounds.width - 28, player.x + player.vx * dt));
  player.y = Math.max(28, Math.min(bounds.height - 28, player.y + player.vy * dt));

  const targetBank = isSideScrollOrientation(orientation) ? clampedY : clampedX;
  player.bankAxis += (targetBank - player.bankAxis) * Math.min(1, dt * 14);

  const rollTriggered = input.barrelRoll && !wingman.prevRollPressed;
  const canRoll = rollTriggered && player.barrelRollCooldown <= 0 && player.barrelRollTimer <= 0;
  if (canRoll) {
    player.barrelRollTimer = BARREL_ROLL_DURATION;
    player.barrelRollCooldown = BARREL_ROLL_COOLDOWN;
    player.barrelRollDirection = targetBank < -0.1 ? -1 : 1;
  }
  wingman.prevRollPressed = input.barrelRoll;

  const podTriggered = input.togglePod && !wingman.prevPodPressed;
  if (podTriggered && player.hasForcePod) {
    player.forcePodAttached = !player.forcePodAttached;
  }
  wingman.prevPodPressed = input.togglePod;

  if (player.hasForcePod) {
    const vectors = getOrientationVectors(orientation);
    const targetPodX = player.x + vectors.forwardX * (player.forcePodAttached ? 30 : 88);
    const targetPodY = player.y + vectors.forwardY * (player.forcePodAttached ? 30 : 88);
    player.forcePodX += (targetPodX - player.forcePodX) * Math.min(1, dt * 10);
    player.forcePodY += (targetPodY - player.forcePodY) * Math.min(1, dt * 10);
    player.forcePodAngle += dt * 4;
  }

  const shouldFire = input.firing && player.fireCooldown <= 0;
  if (shouldFire) {
    fireWingmanWeapon(wingman, orientation, spawnProjectile);
  }
}

function fireWingmanWeapon(
  wingman: WingmanEntity,
  orientation: StageOrientation,
  spawnProjectile: WingmanCallbacks['spawnProjectile']
): void {
  const player = wingman.state;
  const spec = SHIP_SPECS[player.shipId] ?? SHIP_SPECS.viper;
  const vectors = getOrientationVectors(orientation);
  const speed = 780;
  const baseDamage = (player.weapon === 'laser' ? 18 : 13) * spec.damageMultiplier;

  player.fireCooldown = Math.max(0.08, 0.145 / spec.fireRateMultiplier);
  player.muzzleFlashTimer = 0.08;

  const offsets = player.weaponLevel >= 2 ? [-9, 9] : [0];
  for (const lateral of offsets) {
    const spawnX = player.x + vectors.forwardX * 22 + vectors.lateralX * lateral;
    const spawnY = player.y + vectors.forwardY * 22 + vectors.lateralY * lateral;
    spawnProjectile({
      fromPlayer: true,
      kind: player.weapon === 'laser' ? 'laser' : 'pulse',
      x: spawnX,
      y: spawnY,
      vx: vectors.forwardX * speed,
      vy: vectors.forwardY * speed,
      radius: player.weapon === 'laser' ? 5 : 4.5,
      damage: baseDamage,
      color: wingman.accentColor,
      piercing: player.weapon === 'laser',
      homing: false,
      maxLife: 1.4,
    });
  }
}

export function resolveWingmanCollisions(
  wingman: WingmanEntity,
  enemies: readonly EnemyEntity[],
  projectiles: ProjectileEntity[],
  powerUps: PowerUpEntity[],
  callbacks: WingmanCallbacks
): void {
  const player = wingman.state;
  if (player.lives <= 0) return;

  const isRolling = player.barrelRollTimer > 0;
  const isProtected = player.invulnerabilityTimer > 0;

  for (const shot of projectiles) {
    if (!shot.active || shot.fromPlayer) continue;
    const dx = shot.x - player.x;
    const dy = shot.y - player.y;
    const hitDist = player.radius + shot.radius + (isRolling ? 12 : 0);
    if (dx * dx + dy * dy > hitDist * hitDist) continue;

    if (isRolling) {
      callbacks.onDeflectProjectile(shot);
      continue;
    }
    shot.active = false;
    if (!isProtected) {
      applyWingmanDamage(wingman, callbacks);
      return;
    }
  }

  if (!isProtected && !isRolling) {
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const hitDist = player.radius + enemy.radius * 0.78;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        applyWingmanDamage(wingman, callbacks);
        return;
      }
    }
  }

  for (let i = powerUps.length - 1; i >= 0; i -= 1) {
    const item = powerUps[i];
    const dx = item.x - player.x;
    const dy = item.y - player.y;
    const pickupDist = player.radius + item.radius + 14;
    if (dx * dx + dy * dy > pickupDist * pickupDist) continue;

    applyWingmanPowerUp(player, item.kind);
    callbacks.onWingmanPickup(wingman, item.kind);
    powerUps.splice(i, 1);
  }
}

function applyWingmanDamage(wingman: WingmanEntity, callbacks: WingmanCallbacks): void {
  const player = wingman.state;
  if (player.hasShield) {
    player.hasShield = false;
    player.invulnerabilityTimer = 1.2;
    callbacks.onWingmanHit(player.x, player.y, true, false);
    return;
  }
  player.lives = Math.max(0, player.lives - 1);
  player.invulnerabilityTimer = 2.0;
  player.hitFlashTimer = 0.25;
  player.weaponLevel = Math.max(1, player.weaponLevel - 1);
  callbacks.onWingmanHit(player.x, player.y, false, player.lives <= 0);
}

function applyWingmanPowerUp(player: PlayerState, kind: PowerUpKind): void {
  if (kind === 'shield') {
    player.hasShield = true;
    return;
  }
  if (kind === 'speed') {
    player.speedLevel = Math.min(5, player.speedLevel + 1);
    return;
  }
  if (kind === 'force-pod') {
    player.hasForcePod = true;
    return;
  }
  if (kind === 'life') {
    player.lives = Math.min(player.maxLives, player.lives + 1);
    return;
  }
  if (kind === 'laser' || kind === 'spread' || kind === 'missile') {
    player.weapon = kind === 'laser' ? 'laser' : kind === 'missile' ? 'missile' : 'pulse';
    player.weaponLevel = Math.min(4, player.weaponLevel + 1);
  }
}
