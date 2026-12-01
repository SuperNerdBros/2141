import { ArcadeAudioSynth } from './audioSynth';
import {
  BARREL_ROLL_COOLDOWN,
  BARREL_ROLL_DEFLECT_RADIUS,
  BARREL_ROLL_DURATION,
  DAILY_HIGH_SCORE_STORAGE_KEY,
  ENEMY_SPECS,
  HIGH_SCORE_STORAGE_KEY,
  MAX_BIT_DRONES,
  MAX_DEVICE_PIXEL_RATIO,
  PLAYER_HITBOX_RADIUS,
  PLAYER_MAX_SPEED_LEVEL,
  PLAYER_MAX_WEAPON_LEVEL,
  PLAYER_SPEED_STEP,
  SHIP_SEQUENCE,
  SHIP_SPECS,
  SHORT_AXIS_LOGICAL_SIZE,
  WAVE_CHARGE_RATE,
} from './constants';
import {
  applyControlRebind,
  ARROWS_CONTROL_PRESET,
  DEFAULT_CONTROL_BINDINGS,
  readStoredControlBindings,
  WASD_CONTROL_PRESET,
  writeStoredControlBindings,
  type ControlActionId,
  type ControlBindings,
  type ControlPresetId,
} from './controlBindings';
import {
  createWingmanEntity,
  MAX_COOP_PLAYERS,
  resolveWingmanCollisions,
  stepWingman,
  WINGMAN_ACCENT_COLORS,
  type CoopRosterEntry,
  type WingmanEntity,
  type WingmanInput,
} from './coopWingmen';
import type { DifficultyScaler } from './difficultyScaler';
import { FloatingTexts } from './floatingTexts';
import { createInitialInputState, InputController } from './inputController';
import { bossTrack, MusicDirector, stageTrack, TITLE_TRACK, TUTORIAL_TRACK } from './musicDirector';
import type { ObjectPool } from './objectPool';
import {
  getAlongAndCrossCoordinates,
  getAxisLengths,
  getOrientationVectors,
  toWorldFromDistance,
  toWorldPoint,
} from './orientation';
import type { ParticleSystem } from './particleSystem';
import {
  addPilotXp,
  nextPerkLabel,
  type PilotLevelBook,
  pilotBonusLives,
  pilotFor,
  pilotSpeedMultiplier,
  pilotStartingWeaponLevel,
  readStoredPilotLevels,
  writeStoredPilotLevels,
  xpBarFraction,
} from './pilotLevels';
import { generateStageBlueprint, sampleTerrainThicknessAt } from './proceduralLevel';
import {
  deriveDailyStageSeed,
  getDailyDateKey,
  getDailySeedForDate,
  resolveDailyStartOrientation,
} from './random';
import type { RenderSceneState } from './renderer';
import {
  isShipUnlocked,
  type PilotProgress,
  readStoredProgress,
  recordStageClear,
  shipLockHint,
  writeStoredProgress,
} from './shipUnlocks';
import type { SpriteAnimator } from './spriteAnimator';
import {
  buildTutorialSnapshot,
  createInitialTutorialState,
  getCurrentTutorialStepSpec,
  TUTORIAL_STEPS,
  type TutorialState,
} from './tutorialDirector';
import type {
  BitDroneKind,
  BossEntity,
  BossTurret,
  Bounds,
  EnemyEntity,
  EnemyKind,
  WaveEvent,
  ExplosionEntity,
  ExplosionKind,
  GamePhase,
  HudSnapshot,
  InputState,
  PlayerState,
  PowerUpEntity,
  PowerUpKind,
  ProjectileEntity,
  RunMode,
  ShipId,
  StageBlueprint,
  StageClearSummary,
  StageOrientation,
  StarEntity,
} from './types';
import { isPointInsideRect } from './ui/atoms';
import { CANVAS_HUD_HEIGHT, TUTORIAL_BANNER_HEIGHT } from './ui/hudRenderer';
import type { CanvasButtonHitbox, CanvasUiAction } from './ui/types';

export interface EntityPools {
  projectiles: ObjectPool<ProjectileEntity>;
  enemies: ObjectPool<EnemyEntity>;
  explosions: ObjectPool<ExplosionEntity>;
}

function readStoredHighScore(): number {
  if (typeof window === 'undefined') {
    return 0;
  }

  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredHighScore(score: number): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(score));
  } catch {
    return;
  }
}

function readStoredDailyHighScore(dateKey: string): number {
  if (typeof window === 'undefined') {
    return 0;
  }

  try {
    const raw = window.localStorage.getItem(DAILY_HIGH_SCORE_STORAGE_KEY);
    if (!raw) {
      return 0;
    }
    const parsed = JSON.parse(raw) as { dateKey?: string; score?: number };
    const isSameDay = parsed.dateKey === dateKey;
    const storedScore = parsed.score;
    if (isSameDay && typeof storedScore === 'number' && Number.isFinite(storedScore) && storedScore > 0) {
      return storedScore;
    }
    return 0;
  } catch {
    return 0;
  }
}

function writeStoredDailyHighScore(dateKey: string, score: number): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      DAILY_HIGH_SCORE_STORAGE_KEY,
      JSON.stringify({ dateKey, score })
    );
  } catch {
    return;
  }
}

export class ShootEmUpSimulation {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly pools: EntityPools;
  private readonly animator: SpriteAnimator;
  private readonly particleSystem: ParticleSystem;
  private readonly difficultyScaler: DifficultyScaler;
  private readonly audio: ArcadeAudioSynth;
  private readonly music: MusicDirector;
  private readonly inputState: InputState;
  private readonly inputController: InputController;
  private readonly activeHitboxes: CanvasButtonHitbox[] = [];

  private resizeObserver: ResizeObserver | null = null;
  private elapsedTime = 0;
  private trailAccumulator = 0;
  private bossBeamDeflectCooldown = 0;
  private nextEntityId = 1;

  private phase: GamePhase = 'TITLE_MENU';
  private runMode: RunMode = 'arcade';
  private dailyDateKey = getDailyDateKey();
  private dailySeed = getDailySeedForDate(this.dailyDateKey);
  private dailyHighScore = 0;
  private preferredStartOrientation: StageOrientation = 'horizontal';
  private selectedShipId: ShipId = 'valkyrie';
  private bounds: Bounds = { width: 746, height: SHORT_AXIS_LOGICAL_SIZE };
  private blueprint: StageBlueprint;
  private scrollDistance = 0;
  private score = 0;
  private highScore = 0;
  private enemiesDefeated = 0;
  private screenShake = 0;
  private stageBannerTimer = 0;
  private bossWarningTimer = 0;
  private bossSpawned = false;
  private stageBossDefeatTimer = 0;
  private stageBossDefeatGraceTimer = 0;
  private stageBossDefeatFinaleTriggered = false;
  private stageBossDefeatX = 0;
  private stageBossDefeatY = 0;
  private stageCombatScore = 0;
  private stageTurretScore = 0;
  private stagePickupScore = 0;
  private stageDeflectScore = 0;
  private stageBossBounty = 0;
  private stageEnemiesDefeated = 0;
  private stageTurretsDestroyed = 0;
  private stagePickupsCollected = 0;
  private stageDeflections = 0;
  private lastStageClearSummary: StageClearSummary | null = null;
  private pilotProgress: PilotProgress;
  private newlyUnlockedShips: ShipId[] = [];
  private pilotBook: PilotLevelBook;
  private readonly floatingTexts = new FloatingTexts();

  private controlBindings: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS };
  private settingsOpen = false;
  private listeningControlAction: ControlActionId | null = null;

  private player: PlayerState;
  private wingmen: WingmanEntity[] = [];
  private onOpenOnline: (() => void) | null = null;
  private boss: BossEntity;
  private stars: StarEntity[] = [];
  private powerUps: PowerUpEntity[] = [];
  private tutorialState: TutorialState = createInitialTutorialState();

  constructor(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    pools: EntityPools,
    animator: SpriteAnimator,
    particleSystem: ParticleSystem,
    difficultyScaler: DifficultyScaler
  ) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.pools = pools;
    this.animator = animator;
    this.particleSystem = particleSystem;
    this.difficultyScaler = difficultyScaler;
    this.audio = new ArcadeAudioSynth();
    this.music = new MusicDirector();
    this.pilotProgress = readStoredProgress();
    this.pilotBook = readStoredPilotLevels();
    this.controlBindings = readStoredControlBindings();
    this.inputState = createInitialInputState();
    this.inputController = new InputController(this.inputState, this.controlBindings);

    this.highScore = readStoredHighScore();
    this.dailyHighScore = readStoredDailyHighScore(this.dailyDateKey);
    this.blueprint = generateStageBlueprint(1, this.preferredStartOrientation);
    this.player = this.createFreshPlayer();
    this.boss = this.createInactiveBoss();
    this.seedStarfield();
    this.seedStageAmbientDebris();
  }

  attachListeners(): void {
    this.syncCanvasMetrics();
    this.resetPlayerPositionForOrientation();

    this.inputController.attach(this.canvas, {
      getLogicalBounds: () => this.bounds,
      onPauseRequested: () => {
        if (this.settingsOpen) {
          this.closeSettings();
        } else if (this.phase === 'PLAYING') {
          this.pauseGame();
        } else if (this.phase === 'PAUSED') {
          this.resumeGame();
        } else if (this.phase === 'TUTORIAL') {
          this.returnToTitle();
        }
      },
      onConfirmRequested: () => {
        if (this.settingsOpen) {
          return;
        }
        const isTutorialComplete =
          this.phase === 'TUTORIAL' &&
          getCurrentTutorialStepSpec(this.tutorialState).id === 'complete';
        if (this.phase === 'TITLE_MENU' || this.phase === 'GAME_OVER' || isTutorialComplete) {
          this.startNewGame(this.preferredStartOrientation);
        } else if (this.phase === 'STAGE_CLEAR' && this.newlyUnlockedShips.length > 0) {
          this.dismissUnlockReveal();
        } else if (this.phase === 'STAGE_CLEAR') {
          this.advanceToNextStage();
        } else if (this.phase === 'PAUSED') {
          this.resumeGame();
        }
      },
      onUiPointerDown: (logicalX, logicalY) => this.handleUiPointerDown(logicalX, logicalY),
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncCanvasMetrics();
      });
      this.resizeObserver.observe(this.canvas);
    }

    window.addEventListener('resize', this.handleWindowResize);
    window.visualViewport?.addEventListener('resize', this.handleWindowResize);
  }

  detachListeners(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    window.removeEventListener('resize', this.handleWindowResize);
    window.visualViewport?.removeEventListener('resize', this.handleWindowResize);
    this.inputController.detach();
    this.music.stop();
  }

  step(dt: number): void {
    this.elapsedTime += dt;
    this.syncMusic(dt);
    this.floatingTexts.update(dt);
    this.updateStarfield(dt);

    const isTitleDemo = this.phase === 'TITLE_MENU';
    if (isTitleDemo) {
      this.scrollDistance =
        (this.scrollDistance + this.blueprint.scrollSpeed * 0.55 * dt) %
        (this.blueprint.totalLength * 0.6);
      this.updateAmbientDebris(dt, 0.55);
      this.particleSystem.update(dt, this.bounds);
      return;
    }

    const isLiveFlight = this.isActiveFlightPhase();
    const isAftermathPhase =
      this.phase === 'STAGE_CLEAR' ||
      this.phase === 'GAME_OVER' ||
      (this.phase === 'TUTORIAL' && !isLiveFlight);
    if (!isLiveFlight) {
      if (isAftermathPhase) {
        this.screenShake = Math.max(0, this.screenShake - dt * 18);
        this.updateAmbientDebris(dt, 0.35);
        this.particleSystem.update(dt, this.bounds);
        this.updateExplosions(dt);
      }
      return;
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 18);
    this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    this.bossWarningTimer = Math.max(0, this.bossWarningTimer - dt);

    if (this.phase === 'TUTORIAL') {
      this.scrollDistance =
        (this.scrollDistance + this.blueprint.scrollSpeed * 0.7 * dt) %
        (this.blueprint.totalLength * 0.6);
      this.updatePlayer(dt);
      this.emitActiveEngineTrails(dt);
      this.updateTutorialDirector(dt);
      this.updateEnemies(dt);
      this.updateBoss(dt);
      this.updateProjectiles(dt);
      this.updatePowerUps(dt);
      this.updateAmbientDebris(dt, 0.7);
      this.particleSystem.update(dt, this.bounds);
      this.updateExplosions(dt);
      this.resolveCollisions();
      return;
    }

    const isStageBossDetonating =
      this.stageBossDefeatTimer > 0 || this.stageBossDefeatGraceTimer > 0;
    if (isStageBossDetonating) {
      this.updatePlayer(dt);
      this.emitActiveEngineTrails(dt);
      this.updateProjectiles(dt);
      this.updatePowerUps(dt);
      this.updateAmbientDebris(dt, 0.35);
      this.particleSystem.update(dt, this.bounds);
      this.updateExplosions(dt);
      this.resolveCollisions();
      this.updateStageBossDestruction(dt);
      return;
    }

    this.difficultyScaler.recordStageTime(dt);

    const isApproachingBoss = this.scrollDistance >= this.blueprint.totalLength;
    if (!isApproachingBoss) {
      this.scrollDistance += this.blueprint.scrollSpeed * dt;
    }

    this.updatePlayer(dt);
    this.updateWingmen(dt);
    this.emitActiveEngineTrails(dt);
    this.spawnScheduledWaves();
    this.spawnWallTurrets();
    this.checkBossTrigger();
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updatePowerUps(dt);
    this.updateAmbientDebris(dt, isApproachingBoss ? 0.45 : 1);
    this.particleSystem.update(dt, this.bounds);
    this.updateExplosions(dt);
    this.resolveCollisions();
  }

  buildRenderScene(): RenderSceneState {
    const pointer = this.inputController.getPointerState();
    return {
      bounds: this.bounds,
      blueprint: this.blueprint,
      hud: this.buildHudSnapshot(),
      selectedOrientation: this.preferredStartOrientation,
      selectedShipId: this.selectedShipId,
      pointer,
      hitboxes: this.activeHitboxes,
      scrollDistance: this.scrollDistance,
      elapsedTime: this.elapsedTime,
      screenShake: this.screenShake,
      stars: this.stars,
      player: this.player,
      wingmen: this.wingmen,
      enemies: this.pools.enemies.active,
      boss: this.boss,
      projectiles: this.pools.projectiles.active,
      powerUps: this.powerUps,
      particleSystem: this.particleSystem,
      explosions: this.pools.explosions.active,
      bossWarningTimer: this.bossWarningTimer,
      stageBannerTimer: this.stageBannerTimer,
      floatingTexts: this.floatingTexts.items,
      showPlayer: this.phase !== 'TITLE_MENU' && this.phase !== 'GAME_OVER',
    };
  }

  syncCursor(): void {
    const pointer = this.inputController.getPointerState();
    let hoveredButton = false;

    for (let index = 0; index < this.activeHitboxes.length; index++) {
      const box = this.activeHitboxes[index];
      if (!box.disabled && isPointInsideRect(pointer.x, pointer.y, box.rect)) {
        hoveredButton = true;
        break;
      }
    }

    const nextCursor = hoveredButton
      ? 'pointer'
      : this.isActiveFlightPhase()
        ? 'crosshair'
        : 'default';

    if (this.canvas.style.cursor !== nextCursor) {
      this.canvas.style.cursor = nextCursor;
    }
  }

  setStartOrientation(orientation: StageOrientation): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    this.preferredStartOrientation = orientation;
    const isOnTitle = this.phase === 'TITLE_MENU';
    if (isOnTitle) {
      this.blueprint = generateStageBlueprint(1, orientation);
      this.resetPlayerPositionForOrientation();
      this.seedStageAmbientDebris();
    }
  }

  cycleSelectedShip(direction: -1 | 1): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    const currentIndex = SHIP_SEQUENCE.indexOf(this.selectedShipId);
    const totalShips = SHIP_SEQUENCE.length;
    const nextIndex = (currentIndex + direction + totalShips) % totalShips;
    this.selectedShipId = SHIP_SEQUENCE[nextIndex];

    const isOnTitle = this.phase === 'TITLE_MENU';
    if (isOnTitle) {
      this.player = this.createFreshPlayer();
      this.resetPlayerPositionForOrientation();
    }
  }

  startNewGame(startOrientation?: StageOrientation): void {
    if (!this.isSelectedShipFlyable()) {
      return;
    }
    if (startOrientation) {
      this.preferredStartOrientation = startOrientation;
    }

    this.audio.unlock();
    this.difficultyScaler.resetForNewRun();
    this.runMode = 'arcade';
    this.score = 0;
    this.enemiesDefeated = 0;
    this.player = this.createFreshPlayer();
    this.loadStage(1);
    this.phase = 'PLAYING';
  }

  startDailyRun(): void {
    if (!this.isSelectedShipFlyable()) {
      return;
    }
    this.audio.unlock();
    this.audio.playUiSelect();
    this.difficultyScaler.resetForNewRun();
    this.refreshDailySeedMetadata();
    this.runMode = 'daily';
    this.preferredStartOrientation = resolveDailyStartOrientation(this.dailySeed);
    this.score = 0;
    this.enemiesDefeated = 0;
    this.player = this.createFreshPlayer();
    this.loadStage(1);
    this.phase = 'PLAYING';
  }

  startTutorial(): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    this.difficultyScaler.resetForNewRun();
    this.runMode = 'arcade';
    this.score = 0;
    this.enemiesDefeated = 0;
    this.player = this.createFreshPlayer();
    this.tutorialState = createInitialTutorialState();

    const trainingBlueprint = generateStageBlueprint(1, this.preferredStartOrientation);
    for (let index = 0; index < trainingBlueprint.terrainSamples.length; index++) {
      const sample = trainingBlueprint.terrainSamples[index];
      sample.nearWallThickness = 18;
      sample.farWallThickness = 18;
      sample.hasNearTurret = false;
      sample.hasFarTurret = false;
    }
    this.blueprint = trainingBlueprint;
    this.scrollDistance = 0;
    this.bossSpawned = false;
    this.bossWarningTimer = 0;
    this.stageBannerTimer = 0;
    this.screenShake = 0;
    this.resetStageTelemetry();
    this.lastStageClearSummary = null;
    this.pools.enemies.releaseAll();
    this.pools.projectiles.releaseAll();
    this.pools.explosions.releaseAll();
    this.seedStageAmbientDebris();
    this.powerUps.length = 0;
    this.boss = this.createInactiveBoss();
    this.phase = 'TUTORIAL';
    this.resetPlayerPositionForOrientation();
    this.inputController.resetTransientActions();
    this.prepareCurrentTutorialStep();
  }

  advanceTutorialStep(): void {
    if (this.phase !== 'TUTORIAL') {
      return;
    }

    const lastStepIndex = TUTORIAL_STEPS.length - 1;
    if (this.tutorialState.stepIndex >= lastStepIndex) {
      return;
    }

    this.audio.playPowerUp();
    this.tutorialState.stepIndex = Math.min(lastStepIndex, this.tutorialState.stepIndex + 1);
    this.tutorialState.progress = 0;
    this.tutorialState.stepElapsed = 0;
    this.tutorialState.respawnCooldown = 0;
    this.tutorialState.collectedSpeed = false;
    this.tutorialState.collectedShield = false;
    this.tutorialState.podEquipped = false;
    this.tutorialState.podToggled = false;
    this.tutorialState.bossDefeatTimer = 0;
    this.tutorialState.bossDefeatFinaleTriggered = false;
    this.tutorialState.bossDefeatX = 0;
    this.tutorialState.bossDefeatY = 0;
    this.prepareCurrentTutorialStep();
  }

  /** Each new ship gets its own reveal screen; the stage summary follows the last one. */
  dismissUnlockReveal(): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    this.newlyUnlockedShips = this.newlyUnlockedShips.slice(1);
  }

  advanceToNextStage(): void {
    if (this.newlyUnlockedShips.length > 0) {
      return;
    }
    this.audio.unlock();
    const nextStageNumber = this.blueprint.stageNumber + 1;
    this.loadStage(nextStageNumber);
    this.phase = 'PLAYING';
  }

  pauseGame(): void {
    if (this.phase !== 'PLAYING') {
      return;
    }

    this.phase = 'PAUSED';
    this.inputController.resetTransientActions();
  }

  resumeGame(): void {
    if (this.phase !== 'PAUSED') {
      return;
    }

    this.audio.unlock();
    this.phase = 'PLAYING';
  }

  returnToTitle(): void {
    this.phase = 'TITLE_MENU';
    this.floatingTexts.clear();
    this.resetStageTelemetry();
    this.lastStageClearSummary = null;
    this.pools.enemies.releaseAll();
    this.pools.projectiles.releaseAll();
    this.pools.explosions.releaseAll();
    this.powerUps.length = 0;
    this.boss = this.createInactiveBoss();
    this.blueprint = generateStageBlueprint(1, this.preferredStartOrientation);
    this.scrollDistance = 0;
    this.resetPlayerPositionForOrientation();
    this.seedStageAmbientDebris();
  }

  triggerWaveCannon(): void {
    this.audio.unlock();
    this.inputController.triggerWaveAction();
  }

  toggleForcePodLock(): void {
    this.audio.unlock();
    this.inputController.triggerForcePodToggle();
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.music.setMuted(muted);
    return muted;
  }

  /** A locked ship stays on show in the hangar but can't launch: buzz and stay on the title. */
  private isSelectedShipFlyable(): boolean {
    if (isShipUnlocked(this.selectedShipId, this.pilotProgress)) {
      return true;
    }
    this.audio.unlock();
    this.audio.playPlayerHit();
    return false;
  }

  /** Title theme on the menu, a stage track per stage, a boss track from the warning siren on. */
  private syncMusic(dt: number): void {
    const isBossFight =
      this.boss.active ||
      this.bossWarningTimer > 0 ||
      this.stageBossDefeatTimer > 0 ||
      this.stageBossDefeatGraceTimer > 0;
    const stageNumber = this.blueprint.stageNumber;

    if (this.phase === 'TITLE_MENU') {
      this.music.sync(TITLE_TRACK, 1, dt);
    } else if (this.phase === 'TUTORIAL') {
      this.music.sync(this.boss.active ? bossTrack(1) : TUTORIAL_TRACK, 0.8, dt);
    } else if (this.phase === 'PLAYING') {
      this.music.sync(isBossFight ? bossTrack(stageNumber) : stageTrack(stageNumber), 1, dt);
    } else if (this.phase === 'PAUSED') {
      this.music.sync(isBossFight ? bossTrack(stageNumber) : stageTrack(stageNumber), 0.3, dt);
    } else if (this.phase === 'STAGE_CLEAR') {
      this.music.sync(TITLE_TRACK, 0.6, dt);
    } else {
      this.music.sync(null, 0, dt);
    }
  }

  private readonly handleWindowResize = (): void => {
    this.syncCanvasMetrics();
  };

  private syncCanvasMetrics(): void {
    const rect = this.canvas.getBoundingClientRect();
    const fallbackWidth = window.visualViewport?.width ?? window.innerWidth;
    const fallbackHeight = window.visualViewport?.height ?? window.innerHeight;
    const cssWidth = Math.max(240, rect.width > 0 ? rect.width : fallbackWidth);
    const cssHeight = Math.max(240, rect.height > 0 ? rect.height : fallbackHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO);

    const shortSide = Math.min(cssWidth, cssHeight);
    const logicalScale = SHORT_AXIS_LOGICAL_SIZE / shortSide;
    const logicalWidth = Math.round(cssWidth * logicalScale);
    const logicalHeight = Math.round(cssHeight * logicalScale);

    this.bounds = { width: logicalWidth, height: logicalHeight };

    const targetPixelWidth = Math.round(cssWidth * dpr);
    const targetPixelHeight = Math.round(cssHeight * dpr);

    if (this.canvas.width !== targetPixelWidth || this.canvas.height !== targetPixelHeight) {
      this.canvas.width = targetPixelWidth;
      this.canvas.height = targetPixelHeight;
    }

    const scaleX = targetPixelWidth / logicalWidth;
    const scaleY = targetPixelHeight / logicalHeight;
    this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    this.clampPlayerInsidePlayfield();
  }

  private isActiveFlightPhase(): boolean {
    if (this.phase === 'PLAYING') {
      return true;
    }
    if (this.phase === 'TUTORIAL') {
      return getCurrentTutorialStepSpec(this.tutorialState).id !== 'complete';
    }
    return false;
  }

  private handleUiPointerDown(logicalX: number, logicalY: number): boolean {
    for (let index = this.activeHitboxes.length - 1; index >= 0; index--) {
      const box = this.activeHitboxes[index];
      const isHit = !box.disabled && isPointInsideRect(logicalX, logicalY, box.rect);
      if (!isHit) {
        continue;
      }

      this.dispatchUiAction(box.action);
      return true;
    }

    return !this.isActiveFlightPhase();
  }

  private dispatchUiAction(action: CanvasUiAction): void {
    if (action.type === 'start-game') {
      this.startNewGame(this.preferredStartOrientation);
    } else if (action.type === 'start-daily') {
      this.startDailyRun();
    } else if (action.type === 'start-tutorial') {
      this.startTutorial();
    } else if (action.type === 'tutorial-next-step') {
      this.advanceTutorialStep();
    } else if (action.type === 'select-orientation') {
      this.setStartOrientation(action.orientation);
    } else if (action.type === 'cycle-ship') {
      this.cycleSelectedShip(action.direction);
    } else if (action.type === 'pause') {
      this.pauseGame();
    } else if (action.type === 'resume') {
      this.resumeGame();
    } else if (action.type === 'restart') {
      if (this.runMode === 'daily') {
        this.startDailyRun();
      } else {
        this.startNewGame(this.preferredStartOrientation);
      }
    } else if (action.type === 'main-menu') {
      this.returnToTitle();
    } else if (action.type === 'next-stage') {
      this.advanceToNextStage();
    } else if (action.type === 'dismiss-unlock') {
      this.dismissUnlockReveal();
    } else if (action.type === 'toggle-mute') {
      this.toggleMute();
    } else if (action.type === 'fire-wave') {
      this.triggerWaveCannon();
    } else if (action.type === 'toggle-pod') {
      this.toggleForcePodLock();
    } else if (action.type === 'open-settings') {
      this.openSettings();
    } else if (action.type === 'open-online') {
      this.onOpenOnline?.();
    } else if (action.type === 'close-settings') {
      this.closeSettings();
    } else if (action.type === 'start-rebind') {
      this.beginControlRebind(action.controlAction);
    } else if (action.type === 'apply-preset') {
      this.applyControlPreset(action.preset);
    } else if (action.type === 'reset-controls') {
      this.applyControlPreset('wasd');
    }
  }

  private openSettings(): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    this.settingsOpen = true;
    this.listeningControlAction = null;
    this.inputController.setRebindCapture(null);
  }

  private closeSettings(): void {
    this.audio.playUiSelect();
    this.settingsOpen = false;
    this.listeningControlAction = null;
    this.inputController.setRebindCapture(null);
  }

  private beginControlRebind(controlAction: ControlActionId): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    this.listeningControlAction = controlAction;
    this.inputController.setRebindCapture((capturedCode) => {
      const updated = applyControlRebind(this.controlBindings, controlAction, capturedCode);
      this.controlBindings = updated;
      writeStoredControlBindings(updated);
      this.inputController.setBindings(updated);
      this.listeningControlAction = null;
      this.audio.playPowerUp();
    });
  }

  private applyControlPreset(preset: ControlPresetId): void {
    this.audio.unlock();
    this.audio.playUiSelect();
    const nextBindings =
      preset === 'arrows' ? { ...ARROWS_CONTROL_PRESET } : { ...WASD_CONTROL_PRESET };
    this.controlBindings = nextBindings;
    writeStoredControlBindings(nextBindings);
    this.inputController.setBindings(nextBindings);
    this.listeningControlAction = null;
    this.inputController.setRebindCapture(null);
  }

  private createFreshPlayer(): PlayerState {
    const spec = SHIP_SPECS[this.selectedShipId];
    const pilotLevel = pilotFor(this.pilotBook, spec.id).level;
    const startingLives = spec.startingLives + pilotBonusLives(pilotLevel);

    return {
      shipId: spec.id,
      x: 100,
      y: 210,
      vx: 0,
      vy: 0,
      bankAxis: 0,
      muzzleFlashTimer: 0,
      radius: PLAYER_HITBOX_RADIUS,
      lives: startingLives,
      maxLives: Math.max(4, startingLives),
      hasShield: false,
      weapon: spec.startingWeapon,
      weaponLevel: pilotStartingWeaponLevel(pilotLevel),
      speedLevel: 1,
      fireCooldown: 0,
      chargeProgress: 0,
      isCharging: false,
      invulnerabilityTimer: 1.5,
      hitFlashTimer: 0,
      thrusterPhase: 0,
      barrelRollTimer: 0,
      barrelRollCooldown: 0,
      barrelRollDirection: 1,
      hasForcePod: false,
      forcePodAttached: true,
      forcePodX: 130,
      forcePodY: 210,
      forcePodAngle: 0,
      bitDrones: [],
    };
  }

  private createInactiveBoss(): BossEntity {
    return {
      active: false,
      name: '',
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      radius: 40,
      health: 0,
      maxHealth: 1,
      phase: 1,
      age: 0,
      attackTimer: 1.0,
      attackPatternIndex: 0,
      spiralBurstsRemaining: 0,
      spiralTickTimer: 0,
      spiralAngle: 0,
      escortCooldown: 4.5,
      beamChargeTimer: 0,
      beamActiveTimer: 0,
      beamAngle: Math.PI,
      beamSweepRate: 0,
      hitFlashTimer: 0,
      turrets: [],
    };
  }

  private refreshDailySeedMetadata(): void {
    const todayKey = getDailyDateKey();
    if (todayKey !== this.dailyDateKey) {
      this.dailyDateKey = todayKey;
      this.dailySeed = getDailySeedForDate(todayKey);
      this.dailyHighScore = readStoredDailyHighScore(todayKey);
    }
  }

  private resetStageTelemetry(): void {
    this.stageBossDefeatTimer = 0;
    this.stageBossDefeatGraceTimer = 0;
    this.stageBossDefeatFinaleTriggered = false;
    this.stageBossDefeatX = 0;
    this.stageBossDefeatY = 0;
    this.stageCombatScore = 0;
    this.stageTurretScore = 0;
    this.stagePickupScore = 0;
    this.stageDeflectScore = 0;
    this.stageBossBounty = 0;
    this.stageEnemiesDefeated = 0;
    this.stageTurretsDestroyed = 0;
    this.stagePickupsCollected = 0;
    this.stageDeflections = 0;
  }

  private loadStage(stageNumber: number): void {
    this.newlyUnlockedShips = [];
    this.floatingTexts.clear();
    this.difficultyScaler.beginStage();
    this.resetStageTelemetry();
    this.lastStageClearSummary = null;
    const stageSeed =
      this.runMode === 'daily'
        ? deriveDailyStageSeed(this.dailySeed, stageNumber)
        : undefined;
    const activeDifficulty = this.difficultyScaler.getProfile();
    this.blueprint = generateStageBlueprint(
      stageNumber,
      this.preferredStartOrientation,
      stageSeed,
      activeDifficulty
    );
    this.scrollDistance = 0;
    this.bossSpawned = false;
    this.bossWarningTimer = 0;
    this.stageBannerTimer = 2.6;
    this.screenShake = 0;
    this.pools.enemies.releaseAll();
    this.pools.projectiles.releaseAll();
    this.pools.explosions.releaseAll();
    this.seedStageAmbientDebris();
    this.powerUps.length = 0;
    this.boss = this.createInactiveBoss();
    this.player.invulnerabilityTimer = 1.6;
    this.player.chargeProgress = 0;
    this.player.barrelRollTimer = 0;
    this.player.barrelRollCooldown = 0;
    this.bossBeamDeflectCooldown = 0;
    this.resetPlayerPositionForOrientation();
    this.inputController.resetTransientActions();
  }

  private resetPlayerPositionForOrientation(): void {
    const startPoint = toWorldPoint(this.blueprint.orientation, this.bounds, 0.16, 0.5);
    this.player.x = startPoint.x;
    this.player.y = startPoint.y;
    this.clampPlayerInsidePlayfield();
    this.syncForcePodPosition(0.016);
    this.snapBitDronesToPlayer();
  }

  private seedStarfield(): void {
    this.stars.length = 0;
    const starCount = 72;
    for (let index = 0; index < starCount; index++) {
      const depth = 0.25 + Math.random() * 0.75;
      this.stars.push({
        x: Math.random() * this.bounds.width,
        y: Math.random() * this.bounds.height,
        depth,
        size: depth > 0.75 ? 2.5 : 1.5,
      });
    }
  }

  private updateStarfield(dt: number): void {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const baseSpeed = this.blueprint.scrollSpeed * 0.9;
    const { width, height } = this.bounds;

    for (let index = 0; index < this.stars.length; index++) {
      const star = this.stars[index];
      const speed = baseSpeed * (0.3 + star.depth * 1.15);
      star.x += vectors.scroll.x * speed * dt;
      star.y += vectors.scroll.y * speed * dt;

      if (star.x < 0) {
        star.x += width;
        star.y = Math.random() * height;
      } else if (star.x > width) {
        star.x -= width;
        star.y = Math.random() * height;
      }

      if (star.y < 0) {
        star.y += height;
        star.x = Math.random() * width;
      } else if (star.y > height) {
        star.y -= height;
        star.x = Math.random() * width;
      }
    }
  }

  private seedStageAmbientDebris(): void {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    this.particleSystem.clear();
    this.particleSystem.seedAmbientDebris(
      this.bounds,
      vectors.scroll.x,
      vectors.scroll.y,
      this.blueprint.palette.starSecondary,
      this.blueprint.palette.wallTrim,
      this.blueprint.scrollSpeed
    );
  }

  private updateAmbientDebris(dt: number, speedFactor: number): void {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    this.particleSystem.emitAmbientDebris(
      dt,
      this.bounds,
      vectors.scroll.x,
      vectors.scroll.y,
      this.blueprint.palette.starSecondary,
      this.blueprint.palette.wallTrim,
      this.blueprint.scrollSpeed * speedFactor
    );
  }

  private emitActiveEngineTrails(dt: number): void {
    this.trailAccumulator += dt;
    const emitInterval = 1 / 48;
    if (this.trailAccumulator < emitInterval) {
      return;
    }
    this.trailAccumulator = Math.min(this.trailAccumulator - emitInterval, emitInterval);

    const player = this.player;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const exhaustX = -vectors.forward.x;
    const exhaustY = -vectors.forward.y;
    const shipAccent = SHIP_SPECS[player.shipId].accentColor;
    const thrustSpeed = 115 + player.speedLevel * 22;

    this.particleSystem.emitEngineTrail(
      player.x + exhaustX * 15,
      player.y + exhaustY * 15,
      exhaustX,
      exhaustY,
      shipAccent,
      '#fef08a',
      thrustSpeed,
      3.2,
      3.4
    );

    if (player.barrelRollTimer > 0) {
      const rollProgress = 1 - player.barrelRollTimer / BARREL_ROLL_DURATION;
      const swirlAngle = rollProgress * Math.PI * 4 * player.barrelRollDirection;
      const wingSpan = Math.sin(swirlAngle) * 18;
      this.particleSystem.emitEngineTrail(
        player.x + vectors.cross.x * wingSpan + exhaustX * 4,
        player.y + vectors.cross.y * wingSpan + exhaustY * 4,
        exhaustX,
        exhaustY,
        '#38bdf8',
        '#ffffff',
        145,
        2,
        3
      );
      this.particleSystem.emitEngineTrail(
        player.x - vectors.cross.x * wingSpan + exhaustX * 4,
        player.y - vectors.cross.y * wingSpan + exhaustY * 4,
        exhaustX,
        exhaustY,
        '#67e8f9',
        '#ffffff',
        145,
        2,
        2.6
      );
    }

    if (player.hasForcePod) {
      this.particleSystem.emitEngineTrail(
        player.forcePodX + exhaustX * 9,
        player.forcePodY + exhaustY * 9,
        exhaustX,
        exhaustY,
        '#f97316',
        '#fef08a',
        85,
        2,
        2.5
      );
    }

    for (let index = 0; index < player.bitDrones.length; index++) {
      const drone = player.bitDrones[index];
      const droneTrailColor = drone.kind === 'shield' ? '#22d3ee' : '#fb7185';
      this.particleSystem.emitEngineTrail(
        drone.x + exhaustX * 8,
        drone.y + exhaustY * 8,
        exhaustX,
        exhaustY,
        droneTrailColor,
        '#ffffff',
        72,
        1.5,
        2.1
      );
    }
  }

  private updatePlayer(dt: number): void {
    const player = this.player;
    player.thrusterPhase += dt * 28;
    player.invulnerabilityTimer = Math.max(0, player.invulnerabilityTimer - dt);
    player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
    player.muzzleFlashTimer = Math.max(0, player.muzzleFlashTimer - dt);
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.barrelRollTimer = Math.max(0, player.barrelRollTimer - dt);
    player.barrelRollCooldown = Math.max(0, player.barrelRollCooldown - dt);
    this.bossBeamDeflectCooldown = Math.max(0, this.bossBeamDeflectCooldown - dt);

    const pointerDelta = this.inputController.consumePointerDelta();
    const shipBaseSpeed = SHIP_SPECS[player.shipId].baseSpeed;
    const pilotSpeed = pilotSpeedMultiplier(pilotFor(this.pilotBook, player.shipId).level);
    const moveSpeed = (shipBaseSpeed + (player.speedLevel - 1) * PLAYER_SPEED_STEP) * pilotSpeed;

    const keyboardAxisX = (this.inputState.keyRight ? 1 : 0) - (this.inputState.keyLeft ? 1 : 0);
    const keyboardAxisY = (this.inputState.keyDown ? 1 : 0) - (this.inputState.keyUp ? 1 : 0);
    const hasKeyboardDiagonal = keyboardAxisX !== 0 && keyboardAxisY !== 0;
    const diagonalScale = hasKeyboardDiagonal ? 0.7071 : 1;

    const stepX = pointerDelta.dx + keyboardAxisX * moveSpeed * diagonalScale * dt;
    const stepY = pointerDelta.dy + keyboardAxisY * moveSpeed * diagonalScale * dt;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const crossStep = stepX * vectors.cross.x + stepY * vectors.cross.y;
    const targetBank = Math.max(-1, Math.min(1, crossStep / 3.5));
    player.bankAxis += (targetBank - player.bankAxis) * Math.min(1, dt * 14);

    player.x += stepX;
    player.y += stepY;

    this.clampPlayerInsidePlayfield();
    this.syncForcePodPosition(dt);
    this.syncBitDronePositions(dt);

    const wantsBarrelRoll = this.inputState.barrelRollRequested;
    this.inputState.barrelRollRequested = false;
    const canStartBarrelRoll = player.barrelRollTimer <= 0 && player.barrelRollCooldown <= 0;
    if (wantsBarrelRoll && canStartBarrelRoll) {
      this.startBarrelRoll();
    }

    const isBossDestructionActive =
      this.stageBossDefeatTimer > 0 ||
      this.stageBossDefeatGraceTimer > 0 ||
      this.tutorialState.bossDefeatTimer > 0;
    const isFiringInputActive = this.inputState.fireHeld || this.inputState.pointerActive;
    const shouldChargeWave = !isBossDestructionActive && isFiringInputActive;
    if (shouldChargeWave) {
      const isWaveStep =
        this.phase === 'TUTORIAL' &&
        getCurrentTutorialStepSpec(this.tutorialState).id === 'wave-cannon';
      const chargeRate = isWaveStep ? WAVE_CHARGE_RATE * 1.6 : WAVE_CHARGE_RATE;
      player.chargeProgress = Math.min(1, player.chargeProgress + chargeRate * dt);
    }

    if (this.inputState.podToggleRequested && player.hasForcePod) {
      player.forcePodAttached = !player.forcePodAttached;
      this.recordTutorialPodToggle();
    }
    this.inputState.podToggleRequested = false;

    const wantsWavePulse = this.inputState.wavePulseRequested;
    this.inputState.wavePulseRequested = false;
    const hasEnoughCharge = player.chargeProgress >= 0.45;

    if (wantsWavePulse && hasEnoughCharge && !isBossDestructionActive) {
      this.fireChargedWaveCannon();
    }

    const canFirePrimary = !isBossDestructionActive && isFiringInputActive && player.fireCooldown <= 0;
    if (canFirePrimary) {
      this.firePrimaryWeapon();
    }
  }

  private startBarrelRoll(): void {
    const player = this.player;
    player.barrelRollTimer = BARREL_ROLL_DURATION;
    player.barrelRollCooldown = BARREL_ROLL_DURATION + BARREL_ROLL_COOLDOWN;
    player.barrelRollDirection =
      Math.abs(player.bankAxis) > 0.15
        ? player.bankAxis >= 0
          ? 1
          : -1
        : player.barrelRollDirection === 1
          ? -1
          : 1;
    this.audio.playBarrelRoll();
    this.particleSystem.emitWeaponImpact(player.x, player.y, 0, 0, '#38bdf8', 1.15);
  }

  private clampPlayerInsidePlayfield(): void {
    const margin = 16;
    const { orientation } = this.blueprint;
    const { alongLength, crossLength } = getAxisLengths(orientation, this.bounds);
    const coords = getAlongAndCrossCoordinates(
      orientation,
      this.bounds,
      this.player.x,
      this.player.y
    );

    const clampedAlong = Math.max(margin, Math.min(alongLength - margin, coords.along));
    const wallAtPlayer = sampleTerrainThicknessAt(
      this.blueprint,
      Math.max(0, this.scrollDistance + clampedAlong)
    );

    const safeNearBound = wallAtPlayer.near + this.player.radius + 3;
    const safeFarBound = crossLength - wallAtPlayer.far - this.player.radius - 3;

    const hitTerrainWall = coords.cross < safeNearBound - 2 || coords.cross > safeFarBound + 2;
    const clampedCross = Math.max(safeNearBound, Math.min(safeFarBound, coords.cross));

    const worldPoint = toWorldFromDistance(orientation, this.bounds, clampedAlong, clampedCross);
    const topHudMargin = this.phase === 'TUTORIAL' ? TUTORIAL_BANNER_HEIGHT : CANVAS_HUD_HEIGHT;
    const minPlayableY = topHudMargin + this.player.radius + 4;
    const maxPlayableY = Math.max(minPlayableY, this.bounds.height - margin);
    const minPlayableX = margin;
    const maxPlayableX = Math.max(minPlayableX, this.bounds.width - margin);
    this.player.x = Math.max(minPlayableX, Math.min(maxPlayableX, worldPoint.x));
    this.player.y = Math.max(minPlayableY, Math.min(maxPlayableY, worldPoint.y));

    const isVulnerableToTerrain =
      hitTerrainWall && this.phase === 'PLAYING' && this.player.invulnerabilityTimer <= 0;
    if (isVulnerableToTerrain) {
      this.damagePlayer();
    }
  }

  private syncForcePodPosition(dt: number): void {
    const player = this.player;
    if (!player.hasForcePod) {
      return;
    }

    const vectors = getOrientationVectors(this.blueprint.orientation);

    if (player.forcePodAttached) {
      const targetX = player.x + vectors.forward.x * 28;
      const targetY = player.y + vectors.forward.y * 28;
      player.forcePodX += (targetX - player.forcePodX) * Math.min(1, dt * 16);
      player.forcePodY += (targetY - player.forcePodY) * Math.min(1, dt * 16);
      return;
    }

    player.forcePodAngle += dt * 3.4;
    const orbitRadius = 46;
    const targetX = player.x + Math.cos(player.forcePodAngle) * orbitRadius;
    const targetY = player.y + Math.sin(player.forcePodAngle) * orbitRadius;
    player.forcePodX += (targetX - player.forcePodX) * Math.min(1, dt * 10);
    player.forcePodY += (targetY - player.forcePodY) * Math.min(1, dt * 10);
  }

  private snapBitDronesToPlayer(): void {
    const player = this.player;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    for (let index = 0; index < player.bitDrones.length; index++) {
      const drone = player.bitDrones[index];
      const lateralDistance = drone.slot * 36;
      drone.x = player.x + vectors.cross.x * lateralDistance - vectors.forward.x * 6;
      drone.y = player.y + vectors.cross.y * lateralDistance - vectors.forward.y * 6;
    }
  }

  private syncBitDronePositions(dt: number): void {
    const player = this.player;
    if (player.bitDrones.length === 0) {
      return;
    }

    const vectors = getOrientationVectors(this.blueprint.orientation);
    const followRate = Math.min(1, dt * 13);

    for (let index = 0; index < player.bitDrones.length; index++) {
      const drone = player.bitDrones[index];
      drone.muzzleFlashTimer = Math.max(0, drone.muzzleFlashTimer - dt);

      const hoverWave = Math.sin(this.elapsedTime * 4.4 + index * Math.PI) * 5;
      const lateralDistance = drone.slot * 36 + hoverWave * 0.45;
      const forwardOffset = -6 + Math.cos(this.elapsedTime * 3.6 + index * Math.PI) * 4;

      const targetX =
        player.x + vectors.cross.x * lateralDistance + vectors.forward.x * forwardOffset;
      const targetY =
        player.y + vectors.cross.y * lateralDistance + vectors.forward.y * forwardOffset;

      drone.x += (targetX - drone.x) * followRate;
      drone.y += (targetY - drone.y) * followRate;
    }
  }

  private firePrimaryWeapon(): void {
    const player = this.player;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const cadenceBonus = (player.speedLevel - 1) * 0.012;
    const level = player.weaponLevel;
    const muzzleX = player.x + vectors.forward.x * 16;
    const muzzleY = player.y + vectors.forward.y * 16;
    const baseAngle = vectors.shipAngle;

    if (player.weapon === 'spread') {
      const shotCount = level === 1 ? 3 : level === 2 ? 4 : 5;
      const spreadArc = 0.42;
      for (let index = 0; index < shotCount; index++) {
        const fraction = index / (shotCount - 1) - 0.5;
        const angle = baseAngle + fraction * spreadArc;
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'pulse',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(angle) * 560,
          vy: Math.sin(angle) * 560,
          radius: 5,
          damage: 13 + level * 2,
          piercing: false,
          maxLife: 1.5,
          color: '#f59e0b',
        });
      }
      player.fireCooldown = Math.max(0.095, 0.165 - cadenceBonus);
    } else if (player.weapon === 'laser') {
      const beamOffsets = level === 1 ? [0] : level === 2 ? [-6, 6] : [-9, 0, 9];
      for (let index = 0; index < beamOffsets.length; index++) {
        const offset = beamOffsets[index];
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'laser',
          x: muzzleX + vectors.cross.x * offset,
          y: muzzleY + vectors.cross.y * offset,
          vx: vectors.forward.x * 760,
          vy: vectors.forward.y * 760,
          radius: 5,
          damage: 16 + level * 4,
          piercing: true,
          maxLife: 1.1,
          color: '#38bdf8',
        });
      }
      player.fireCooldown = Math.max(0.11, 0.185 - cadenceBonus);
    } else if (player.weapon === 'homing') {
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'pulse',
        x: muzzleX,
        y: muzzleY,
        vx: vectors.forward.x * 580,
        vy: vectors.forward.y * 580,
        radius: 5,
        damage: 14 + level * 2,
        piercing: false,
        maxLife: 1.5,
        color: '#38bdf8',
      });
      const missileSides = level >= 2 ? [-1, 1] : [1];
      for (let index = 0; index < missileSides.length; index++) {
        const side = missileSides[index];
        const launchAngle = baseAngle + side * 0.45;
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'missile',
          x: player.x + vectors.cross.x * side * 12,
          y: player.y + vectors.cross.y * side * 12,
          vx: Math.cos(launchAngle) * 320,
          vy: Math.sin(launchAngle) * 320,
          radius: 5,
          damage: 15 + level * 3,
          piercing: false,
          maxLife: 2.2,
          color: '#c084fc',
        });
      }
      player.fireCooldown = Math.max(0.13, 0.21 - cadenceBonus);
    } else {
      const twinOffsets = level === 1 ? [0] : level === 2 ? [-5, 5] : [-8, 0, 8];
      for (let index = 0; index < twinOffsets.length; index++) {
        const offset = twinOffsets[index];
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'pulse',
          x: muzzleX + vectors.cross.x * offset,
          y: muzzleY + vectors.cross.y * offset,
          vx: vectors.forward.x * 610,
          vy: vectors.forward.y * 610,
          radius: 4.5,
          damage: 14 + level * 3,
          piercing: false,
          maxLife: 1.4,
          color: '#38bdf8',
        });
      }
      player.fireCooldown = Math.max(0.085, 0.145 - cadenceBonus);
    }

    if (player.hasForcePod) {
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'pulse',
        x: player.forcePodX + vectors.forward.x * 12,
        y: player.forcePodY + vectors.forward.y * 12,
        vx: vectors.forward.x * 620,
        vy: vectors.forward.y * 620,
        radius: 5,
        damage: 12 + level * 2,
        piercing: false,
        maxLife: 1.3,
        color: '#f97316',
      });
    }

    this.fireBitDroneWeapons(vectors, level);

    player.muzzleFlashTimer = 0.06;
    this.audio.playShot();
  }

  private fireBitDroneWeapons(
    vectors: ReturnType<typeof getOrientationVectors>,
    level: number
  ): void {
    const bitDrones = this.player.bitDrones;
    for (let index = 0; index < bitDrones.length; index++) {
      const drone = bitDrones[index];
      const muzzleX = drone.x + vectors.forward.x * 12;
      const muzzleY = drone.y + vectors.forward.y * 12;

      if (drone.kind === 'assault') {
        const barrelOffsets = [-5, 5];
        for (let barrelIndex = 0; barrelIndex < barrelOffsets.length; barrelIndex++) {
          const offset = barrelOffsets[barrelIndex];
          this.spawnProjectile({
            fromPlayer: true,
            kind: 'pulse',
            x: muzzleX + vectors.cross.x * offset,
            y: muzzleY + vectors.cross.y * offset,
            vx: vectors.forward.x * 660,
            vy: vectors.forward.y * 660,
            radius: 4,
            damage: 9 + level * 2,
            piercing: false,
            maxLife: 1.25,
            color: '#fb7185',
          });
        }
        drone.muzzleFlashTimer = 0.14;
      } else {
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'pulse',
          x: muzzleX,
          y: muzzleY,
          vx: vectors.forward.x * 600,
          vy: vectors.forward.y * 600,
          radius: 4,
          damage: 9 + level * 2,
          piercing: false,
          maxLife: 1.25,
          color: '#22d3ee',
        });
        drone.muzzleFlashTimer = 0.1;
      }
    }
  }

  private fireChargedWaveCannon(): void {
    const player = this.player;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const chargeStrength = player.chargeProgress;

    this.spawnProjectile({
      fromPlayer: true,
      kind: 'wave',
      x: player.x + vectors.forward.x * 22,
      y: player.y + vectors.forward.y * 22,
      vx: vectors.forward.x * 680,
      vy: vectors.forward.y * 680,
      radius: 14 + chargeStrength * 14,
      damage: 45 + chargeStrength * 95,
      piercing: true,
      maxLife: 1.3,
      color: '#facc15',
    });

    player.chargeProgress = 0;
    this.screenShake = Math.max(this.screenShake, 4.5);
    this.audio.playWaveCannon();
  }

  private spawnScheduledWaves(): void {
    const waves = this.blueprint.waves;
    const { orientation } = this.blueprint;
    const { alongLength, crossLength } = getAxisLengths(orientation, this.bounds);

    for (let index = 0; index < waves.length; index++) {
      const wave = waves[index];
      const shouldTrigger = !wave.spawned && this.scrollDistance >= wave.triggerDistance;
      if (!shouldTrigger) {
        continue;
      }

      wave.spawned = true;

      if (wave.pattern === 'sine-squad') {
        for (let slot = 0; slot < wave.enemyCount; slot++) {
          const spawnPos = toWorldFromDistance(
            orientation,
            this.bounds,
            alongLength + 34 + slot * 42,
            crossLength * wave.crossAnchorRatio
          );
          this.spawnEnemy('drone', spawnPos.x, spawnPos.y, slot * 0.65, false);
        }
      } else if (wave.pattern === 'pincer') {
        for (let slot = 0; slot < wave.enemyCount; slot++) {
          const isNearSide = slot % 2 === 0;
          const crossRatio = isNearSide ? 0.25 : 0.75;
          const spawnPos = toWorldFromDistance(
            orientation,
            this.bounds,
            alongLength + 28 + slot * 36,
            crossLength * crossRatio
          );
          this.spawnEnemy('interceptor', spawnPos.x, spawnPos.y, slot * 0.4, false);
        }
      } else if (wave.pattern === 'carrier-escort') {
        const carrierPos = toWorldFromDistance(
          orientation,
          this.bounds,
          alongLength + 46,
          crossLength * wave.crossAnchorRatio
        );
        this.spawnEnemy('carrier', carrierPos.x, carrierPos.y, 0, true);

        const escortOffsets = [-54, 54];
        for (let slot = 0; slot < escortOffsets.length; slot++) {
          const escortCross = Math.max(
            75,
            Math.min(crossLength - 75, crossLength * wave.crossAnchorRatio + escortOffsets[slot])
          );
          const escortPos = toWorldFromDistance(
            orientation,
            this.bounds,
            alongLength + 84,
            escortCross
          );
          this.spawnEnemy('drone', escortPos.x, escortPos.y, slot, false);
        }
      } else if (wave.pattern === 'bomber-line') {
        for (let slot = 0; slot < Math.min(3, wave.enemyCount); slot++) {
          const crossRatio = 0.28 + slot * 0.22;
          const spawnPos = toWorldFromDistance(
            orientation,
            this.bounds,
            alongLength + 36 + slot * 52,
            crossLength * crossRatio
          );
          this.spawnEnemy('bomber', spawnPos.x, spawnPos.y, slot, false);
        }
      } else if (wave.pattern === 'supply-run') {
        const podPos = toWorldFromDistance(
          orientation,
          this.bounds,
          alongLength + 42,
          crossLength * wave.crossAnchorRatio
        );
        this.spawnEnemy('supply-pod', podPos.x, podPos.y, 0, true);

        const guardPos = toWorldFromDistance(
          orientation,
          this.bounds,
          alongLength + 82,
          crossLength * (1 - wave.crossAnchorRatio)
        );
        this.spawnEnemy('interceptor', guardPos.x, guardPos.y, 0.5, false);
      } else {
        this.spawnFormation(wave, alongLength, crossLength);
      }
    }
  }

  /** The newer formations, each flying one of the wave-assigned flight paths. */
  private spawnFormation(wave: WaveEvent, alongLength: number, crossLength: number): void {
    const { orientation } = this.blueprint;
    const at = (along: number, cross: number) =>
      toWorldFromDistance(orientation, this.bounds, along, Math.max(40, Math.min(crossLength - 40, cross)));
    const anchorCross = crossLength * wave.crossAnchorRatio;

    if (wave.pattern === 'v-sweep') {
      // A V of drones, the leader's point aimed at the player.
      const wingSize = Math.max(2, Math.min(3, Math.floor(wave.enemyCount / 2)));
      for (let rank = -wingSize; rank <= wingSize; rank++) {
        const pos = at(alongLength + 34 + Math.abs(rank) * 30, anchorCross + rank * 30);
        const enemy = this.spawnEnemy('drone', pos.x, pos.y, 0, false);
        enemy.flight = 'v-sweep';
      }
    } else if (wave.pattern === 'snake-chain') {
      const segments = Math.max(5, Math.min(9, wave.enemyCount + 3));
      const spacing = 26;
      const segmentDelay = spacing / ENEMY_SPECS.drone.speed;
      for (let slot = 0; slot < segments; slot++) {
        const pos = at(alongLength + 30 + slot * spacing, anchorCross);
        const kind: EnemyKind = this.blueprint.stageNumber >= 2 ? 'weaver' : 'drone';
        const enemy = this.spawnEnemy(kind, pos.x, pos.y, -2.6 * segmentDelay * slot, slot === 0);
        enemy.flight = 'snake';
      }
    } else if (wave.pattern === 'loop-dive') {
      const count = Math.max(2, Math.min(5, wave.enemyCount));
      for (let slot = 0; slot < count; slot++) {
        const side = slot % 2 === 0 ? 1 : -1;
        const pos = at(alongLength + 30 + slot * 46, crossLength * (side > 0 ? 0.3 : 0.7));
        const kind: EnemyKind = this.blueprint.stageNumber >= 3 ? 'swooper' : 'interceptor';
        const enemy = this.spawnEnemy(kind, pos.x, pos.y, slot, false);
        enemy.flight = 'loop-dive';
        enemy.flightA = side;
      }
    } else if (wave.pattern === 'rear-swarm') {
      // They come from behind the player, so give a moment's warning.
      const count = Math.max(2, Math.min(4, wave.enemyCount));
      for (let slot = 0; slot < count; slot++) {
        const pos = at(-30 - slot * 34, crossLength * (0.2 + (slot / Math.max(1, count - 1)) * 0.6));
        const enemy = this.spawnEnemy('interceptor', pos.x, pos.y, slot * 0.9, false);
        enemy.flight = 'from-behind';
        enemy.fireTimer = 1.6 + slot * 0.3;
      }
      this.audio.playBossWarning();
      this.floatingTexts.add('REAR CONTACT!', this.player.x, this.player.y - 34, '#f87171', 1.6, 'large');
    } else if (wave.pattern === 'wall-crawlers') {
      const count = Math.max(2, Math.min(4, Math.ceil(wave.enemyCount / 2)));
      for (let slot = 0; slot < count; slot++) {
        const side: 'near' | 'far' = slot % 2 === 0 ? 'near' : 'far';
        const along = alongLength + 30 + slot * 60;
        const wall = sampleTerrainThicknessAt(this.blueprint, Math.max(0, this.scrollDistance + along));
        const cross = side === 'near' ? wall.near + 16 : crossLength - wall.far - 16;
        const pos = toWorldFromDistance(orientation, this.bounds, along, cross);
        const enemy = this.spawnEnemy('turret', pos.x, pos.y, slot, false, side);
        enemy.flight = 'wall-crawl';
      }
    } else if (wave.pattern === 'ambush') {
      // A ring of interceptors (and a bomber at heavier counts) takes up firing positions.
      const count = Math.max(4, Math.min(6, wave.enemyCount + 1));
      for (let slot = 0; slot < count; slot++) {
        const spread = count === 1 ? 0.5 : slot / (count - 1);
        const holdAlong = alongLength * (0.62 + Math.abs(spread - 0.5) * 0.22);
        const holdCross = crossLength * (0.18 + spread * 0.64);
        const pos = at(alongLength + 40 + slot * 18, holdCross);
        const kind: EnemyKind = slot === Math.floor(count / 2) && count >= 5 ? 'bomber' : 'interceptor';
        const enemy = this.spawnEnemy(kind, pos.x, pos.y, slot * 0.8, slot === 0);
        enemy.flight = 'ambush';
        enemy.flightA = holdAlong;
        enemy.flightB = holdCross;
      }
      this.audio.playBossWarning();
      this.floatingTexts.add('AMBUSH!', this.bounds.width / 2, this.bounds.height * 0.3, '#fbbf24', 1.8, 'large');
    } else if (wave.pattern === 'lancer-strike') {
      const count = Math.max(2, Math.min(4, wave.enemyCount - 1));
      for (let slot = 0; slot < count; slot++) {
        const pos = at(alongLength + 30, crossLength * (0.2 + (slot / Math.max(1, count - 1)) * 0.6));
        const enemy = this.spawnEnemy('lancer', pos.x, pos.y, slot, false);
        enemy.flight = 'charge';
        enemy.flightA = slot * 0.35;
      }
    } else if (wave.pattern === 'mine-pass') {
      const pos = at(alongLength + 50, anchorCross);
      this.spawnEnemy('mine-layer', pos.x, pos.y, 0, true);
      const escort = at(alongLength + 90, crossLength - anchorCross);
      this.spawnEnemy('drone', escort.x, escort.y, 1, false);
    } else if (wave.pattern === 'splitter-drift') {
      const count = Math.max(2, Math.min(3, wave.enemyCount - 2));
      for (let slot = 0; slot < count; slot++) {
        const pos = at(alongLength + 44 + slot * 70, crossLength * (0.3 + slot * 0.2));
        this.spawnEnemy('splitter', pos.x, pos.y, slot * 1.3, false);
      }
    } else if (wave.pattern === 'sniper-nest') {
      for (const side of [0.22, 0.78]) {
        const holdCross = crossLength * side;
        const pos = at(alongLength + 40, holdCross);
        const enemy = this.spawnEnemy('sniper', pos.x, pos.y, side * 4, false);
        enemy.flight = 'ambush';
        enemy.flightA = alongLength * 0.86;
        enemy.flightB = holdCross;
        enemy.fireTimer = 1.4;
      }
    } else if (wave.pattern === 'shield-wall') {
      const count = Math.max(2, Math.min(4, wave.enemyCount - 1));
      for (let slot = 0; slot < count; slot++) {
        const pos = at(alongLength + 50, crossLength * (0.18 + (slot / Math.max(1, count - 1)) * 0.64));
        this.spawnEnemy('shield-bearer', pos.x, pos.y, slot * 0.7, slot === 0);
      }
    } else if (wave.pattern === 'gunship-raid') {
      const pos = at(alongLength + 70, crossLength * 0.5);
      const gunship = this.spawnEnemy('gunship', pos.x, pos.y, 0, true);
      gunship.flight = 'ambush';
      gunship.flightA = alongLength * 0.72;
      gunship.flightB = crossLength * 0.5;
      for (const side of [0.22, 0.78]) {
        const escort = at(alongLength + 30, crossLength * side);
        this.spawnEnemy('interceptor', escort.x, escort.y, side * 3, false);
      }
      this.audio.playBossWarning();
      this.floatingTexts.add('GUNSHIP INBOUND!', this.bounds.width / 2, this.bounds.height * 0.3, '#f43f5e', 2, 'large');
    }
  }

  private spawnWallTurrets(): void {
    const { orientation, terrainSamples } = this.blueprint;
    const { alongLength, crossLength } = getAxisLengths(orientation, this.bounds);
    const spawnHorizon = this.scrollDistance + alongLength + 24;

    for (let index = 0; index < terrainSamples.length; index++) {
      const sample = terrainSamples[index];
      const isReady =
        !sample.turretsSpawned &&
        sample.distance <= spawnHorizon &&
        sample.distance >= this.scrollDistance + alongLength - 30;
      if (!isReady) {
        continue;
      }

      sample.turretsSpawned = true;
      const aheadOffset = sample.distance - this.scrollDistance;

      if (sample.hasNearTurret) {
        const pos = toWorldFromDistance(
          orientation,
          this.bounds,
          aheadOffset,
          sample.nearWallThickness + 10
        );
        this.spawnEnemy('turret', pos.x, pos.y, 0, false, 'near');
      }

      if (sample.hasFarTurret) {
        const pos = toWorldFromDistance(
          orientation,
          this.bounds,
          aheadOffset,
          crossLength - sample.farWallThickness - 10
        );
        this.spawnEnemy('turret', pos.x, pos.y, 0, false, 'far');
      }
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    phaseOffset: number,
    guaranteedDrop: boolean,
    anchorSide: 'near' | 'far' | 'none' = 'none'
  ): EnemyEntity {
    const spec = ENEMY_SPECS[kind];
    const healthMultiplier = 1 + (this.blueprint.stageNumber - 1) * 0.22;
    const maxHealth = Math.round(spec.health * healthMultiplier);

    const enemy = this.pools.enemies.acquire();
    enemy.id = this.nextEntityId++;
    enemy.kind = kind;
    enemy.x = x;
    enemy.y = y;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.radius = spec.radius;
    enemy.health = maxHealth;
    enemy.maxHealth = maxHealth;
    enemy.scoreValue = spec.score;
    enemy.age = 0;
    enemy.fireTimer = 0.7 + Math.random() * 0.9;
    enemy.muzzleFlashTimer = 0;
    enemy.phaseOffset = phaseOffset;
    enemy.anchorSide = anchorSide;
    enemy.hitFlashTimer = 0;
    enemy.guaranteedDrop = guaranteedDrop;
    enemy.flight = 'cruise';
    enemy.flightA = 0;
    enemy.flightB = 0;
    enemy.turnAngle = 0;
    return enemy;
  }

  private checkBossTrigger(): void {
    const reachedEnd = this.scrollDistance >= this.blueprint.totalLength;
    if (!reachedEnd || this.bossSpawned) {
      return;
    }

    const warningNotStarted = this.bossWarningTimer === 0 && !this.boss.active;
    if (warningNotStarted) {
      this.bossSpawned = true;
      this.bossWarningTimer = 2.3;
      this.audio.playBossWarning();
      this.activateStageBoss();
    }
  }

  private activateStageBoss(): void {
    const { orientation, stageNumber, bossName } = this.blueprint;
    const spawnPoint = toWorldPoint(orientation, this.bounds, 1.18, 0.5);
    const holdPoint = toWorldPoint(orientation, this.bounds, 0.78, 0.5);

    const coreHealth = 2400 + (stageNumber - 1) * 950;
    const turretHealth = 520 + (stageNumber - 1) * 200;

    const turretConfigs = [
      { offsetAlong: -18, offsetCross: -66 },
      { offsetAlong: -18, offsetCross: 66 },
    ];

    const turrets: BossTurret[] = turretConfigs.map((config, idx) => ({
      id: idx + 1,
      offsetAlong: config.offsetAlong,
      offsetCross: config.offsetCross,
      worldX: spawnPoint.x,
      worldY: spawnPoint.y,
      radius: 17,
      health: turretHealth,
      maxHealth: turretHealth,
      fireTimer: 0.95 + idx * 0.4,
      muzzleFlashTimer: 0,
      hitFlashTimer: 0,
      destroyed: false,
    }));

    this.boss = {
      active: true,
      name: bossName,
      x: spawnPoint.x,
      y: spawnPoint.y,
      targetX: holdPoint.x,
      targetY: holdPoint.y,
      radius: 40,
      health: coreHealth,
      maxHealth: coreHealth,
      phase: 1,
      age: 0,
      attackTimer: 0.9,
      attackPatternIndex: 0,
      spiralBurstsRemaining: 0,
      spiralTickTimer: 0,
      spiralAngle: 0,
      escortCooldown: 4.5,
      beamChargeTimer: 0,
      beamActiveTimer: 0,
      beamAngle: getOrientationVectors(orientation).shipAngle + Math.PI,
      beamSweepRate: 0,
      hitFlashTimer: 0,
      turrets,
    };

    this.syncBossTurretPositions();
  }

  private activateTutorialBoss(): void {
    const { orientation } = this.blueprint;
    const spawnPoint = toWorldPoint(orientation, this.bounds, 1.16, 0.5);
    const holdPoint = toWorldPoint(orientation, this.bounds, 0.78, 0.5);
    const coreHealth = 260;
    const turretHealth = 140;

    const turretConfigs = [
      { offsetAlong: -18, offsetCross: -62 },
      { offsetAlong: -18, offsetCross: 62 },
    ];

    const turrets: BossTurret[] = turretConfigs.map((config, idx) => ({
      id: idx + 1,
      offsetAlong: config.offsetAlong,
      offsetCross: config.offsetCross,
      worldX: spawnPoint.x,
      worldY: spawnPoint.y,
      radius: 17,
      health: turretHealth,
      maxHealth: turretHealth,
      fireTimer: 1.4 + idx * 0.55,
      muzzleFlashTimer: 0,
      hitFlashTimer: 0,
      destroyed: false,
    }));

    this.boss = {
      active: true,
      name: 'Sim Dreadnought',
      x: spawnPoint.x,
      y: spawnPoint.y,
      targetX: holdPoint.x,
      targetY: holdPoint.y,
      radius: 40,
      health: coreHealth,
      maxHealth: coreHealth,
      phase: 1,
      age: 0,
      attackTimer: 1.5,
      attackPatternIndex: 0,
      spiralBurstsRemaining: 0,
      spiralTickTimer: 0,
      spiralAngle: 0,
      escortCooldown: 99,
      beamChargeTimer: 0,
      beamActiveTimer: 0,
      beamAngle: getOrientationVectors(orientation).shipAngle + Math.PI,
      beamSweepRate: 0,
      hitFlashTimer: 0,
      turrets,
    };

    this.bossWarningTimer = 1.4;
    this.audio.playBossWarning();
    this.syncBossTurretPositions();
  }

  private updateEnemies(dt: number): void {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const { width, height } = this.bounds;
    const enemies = this.pools.enemies.active;
    const isTutorialMode = this.phase === 'TUTORIAL';

    for (let index = enemies.length - 1; index >= 0; index--) {
      const enemy = enemies[index];
      const spec = ENEMY_SPECS[enemy.kind];
      enemy.age += dt;
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      enemy.muzzleFlashTimer = Math.max(0, enemy.muzzleFlashTimer - dt);
      enemy.fireTimer -= dt;

      if (isTutorialMode) {
        const hoverPoint = this.toTutorialArenaPoint(0.72, 0.3 + (enemy.phaseOffset % 3) * 0.2);
        const swayOffset = Math.sin(enemy.age * 2.2 + enemy.phaseOffset) * 28;
        const targetX = hoverPoint.x + vectors.cross.x * swayOffset;
        const targetY = Math.max(
          TUTORIAL_BANNER_HEIGHT + 24,
          Math.min(height - 54, hoverPoint.y + vectors.cross.y * swayOffset)
        );
        enemy.x += (targetX - enemy.x) * Math.min(1, dt * 3.2);
        enemy.y += (targetY - enemy.y) * Math.min(1, dt * 3.2);

        const stepId = getCurrentTutorialStepSpec(this.tutorialState).id;
        const shouldFireTrainingShots =
          stepId === 'speed-shield' || stepId === 'force-pod' || stepId === 'bit-drones';
        if (shouldFireTrainingShots && enemy.fireTimer <= 0) {
          this.fireTutorialTrainingOrb(enemy);
        }
        continue;
      }

      const speedScale = this.blueprint.enemySpeedMultiplier;
      if (enemy.flight !== 'cruise') {
        this.updateEnemyFlight(enemy, dt, vectors, speedScale);
      } else if (enemy.kind === 'turret') {
        enemy.x += vectors.scroll.x * this.blueprint.scrollSpeed * dt;
        enemy.y += vectors.scroll.y * this.blueprint.scrollSpeed * dt;
      } else if (enemy.kind === 'drone' || enemy.kind === 'supply-pod') {
        const waveMotion = Math.cos(enemy.age * 3.8 + enemy.phaseOffset) * 76 * speedScale;
        const forwardSpeed = spec.speed * speedScale;
        enemy.x += (vectors.scroll.x * forwardSpeed + vectors.cross.x * waveMotion) * dt;
        enemy.y += (vectors.scroll.y * forwardSpeed + vectors.cross.y * waveMotion) * dt;
      } else if (enemy.kind === 'interceptor') {
        const toPlayerCross =
          (this.player.x - enemy.x) * vectors.cross.x +
          (this.player.y - enemy.y) * vectors.cross.y;
        const maxTrack = 135 * speedScale;
        const trackVelocity = Math.max(-maxTrack, Math.min(maxTrack, toPlayerCross * 2.1 * speedScale));
        const forwardSpeed = spec.speed * speedScale;
        enemy.x += (vectors.scroll.x * forwardSpeed + vectors.cross.x * trackVelocity) * dt;
        enemy.y += (vectors.scroll.y * forwardSpeed + vectors.cross.y * trackVelocity) * dt;
      } else if (enemy.kind === 'splitter-shard') {
        // Shards scatter outward from the burst, then fall in with the scroll.
        const scatter = Math.max(0, 1 - enemy.age * 1.6) * 150 * enemy.flightA * speedScale;
        const forwardSpeed = spec.speed * speedScale;
        enemy.x += (vectors.scroll.x * forwardSpeed + vectors.cross.x * scatter) * dt;
        enemy.y += (vectors.scroll.y * forwardSpeed + vectors.cross.y * scatter) * dt;
      } else {
        // Carriers, bombers and the heavier new craft drift slowly forward.
        const drift = Math.sin(enemy.age * 2.2 + enemy.phaseOffset) * 44 * speedScale;
        const forwardSpeed = spec.speed * speedScale;
        enemy.x += (vectors.scroll.x * forwardSpeed + vectors.cross.x * drift) * dt;
        enemy.y += (vectors.scroll.y * forwardSpeed + vectors.cross.y * drift) * dt;
      }

      const isInsideArena =
        enemy.x > 10 && enemy.x < width - 10 && enemy.y > CANVAS_HUD_HEIGHT && enemy.y < height - 10;

      const hasEngineExhaust =
        isInsideArena &&
        (enemy.kind === 'interceptor' || enemy.kind === 'bomber' || enemy.kind === 'carrier');
      if (hasEngineExhaust && Math.random() < dt * 24) {
        const exhaustDirX = vectors.forward.x;
        const exhaustDirY = vectors.forward.y;
        const exhaustColor = enemy.kind === 'interceptor' ? '#f43f5e' : '#f97316';
        this.particleSystem.emitEngineTrail(
          enemy.x + exhaustDirX * (enemy.radius * 0.75),
          enemy.y + exhaustDirY * (enemy.radius * 0.75),
          exhaustDirX,
          exhaustDirY,
          exhaustColor,
          '#fef08a',
          78,
          2,
          enemy.kind === 'carrier' ? 3.2 : 2.3
        );
      }

      const isUnarmed =
        enemy.kind === 'supply-pod' ||
        enemy.kind === 'weaver' ||
        enemy.kind === 'lancer' ||
        enemy.kind === 'splitter-shard';
      if (enemy.fireTimer <= 0 && isInsideArena && !isUnarmed) {
        this.fireEnemyAttack(enemy);
      }

      const outMargin = 140;
      const isOffScreen =
        enemy.x < -outMargin ||
        enemy.x > width + outMargin ||
        enemy.y < -outMargin ||
        enemy.y > height + outMargin;

      if (isOffScreen && enemy.age > 1.2) {
        this.pools.enemies.releaseAt(index);
      }
    }
  }

  /**
   * Wave-assigned flight paths. Movement is worked out in stage axes: `along` is the scroll
   * direction (toward the player's side), `cross` runs across the corridor.
   */
  private updateEnemyFlight(
    enemy: EnemyEntity,
    dt: number,
    vectors: ReturnType<typeof getOrientationVectors>,
    speedScale: number
  ): void {
    const spec = ENEMY_SPECS[enemy.kind];
    const speed = spec.speed * speedScale;
    let alongVelocity = 0;
    let crossVelocity = 0;
    let faceHeading = false;

    if (enemy.flight === 'v-sweep') {
      alongVelocity = speed * 1.25;
      // After the formation has shown itself, each wing peels toward the player.
      if (enemy.age > 1.4) {
        const toPlayerCross =
          (this.player.x - enemy.x) * vectors.cross.x + (this.player.y - enemy.y) * vectors.cross.y;
        crossVelocity = Math.max(-70, Math.min(70, toPlayerCross * 1.2)) * speedScale;
      }
    } else if (enemy.flight === 'snake') {
      // Every segment rides the same sine path; phaseOffset is the segment's delay along it.
      alongVelocity = speed;
      crossVelocity = Math.cos(enemy.age * 2.6 + enemy.phaseOffset) * 110 * speedScale;
      faceHeading = true;
    } else if (enemy.flight === 'loop-dive') {
      const loopStart = 0.8;
      const loopDuration = 1.5;
      const fast = speed * 1.35;
      if (enemy.age < loopStart) {
        alongVelocity = fast;
      } else if (enemy.age < loopStart + loopDuration) {
        const theta = ((enemy.age - loopStart) / loopDuration) * Math.PI * 2;
        alongVelocity = fast * Math.cos(theta);
        crossVelocity = fast * Math.sin(theta) * enemy.flightA;
      } else {
        // Lock a dive line at where the player is now, then commit to it.
        if (enemy.vx === 0 && enemy.vy === 0) {
          const angle = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
          const diveSpeed = 270 * speedScale;
          enemy.vx = Math.cos(angle) * diveSpeed;
          enemy.vy = Math.sin(angle) * diveSpeed;
        }
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
        this.faceEnemyToward(enemy, enemy.vx, enemy.vy, vectors);
        return;
      }
      faceHeading = true;
    } else if (enemy.flight === 'from-behind') {
      alongVelocity = -speed * 1.2;
      crossVelocity = Math.sin(enemy.age * 2 + enemy.phaseOffset) * 40 * speedScale;
      faceHeading = true;
    } else if (enemy.flight === 'wall-crawl') {
      // Crawl a bit faster than the wall scrolls, glued to its edge.
      alongVelocity = this.blueprint.scrollSpeed + 45 * speedScale;
      const coords = getAlongAndCrossCoordinates(this.blueprint.orientation, this.bounds, enemy.x, enemy.y);
      const { crossLength } = getAxisLengths(this.blueprint.orientation, this.bounds);
      const wall = sampleTerrainThicknessAt(this.blueprint, Math.max(0, this.scrollDistance + coords.along));
      const targetCross =
        enemy.anchorSide === 'near'
          ? wall.near + enemy.radius + 2
          : crossLength - wall.far - enemy.radius - 2;
      crossVelocity = (targetCross - coords.cross) * 9;
    } else if (enemy.flight === 'charge') {
      // Brake and line up on the player, then dash straight through.
      const lineUp = 1.1 + enemy.flightA;
      if (enemy.age < lineUp) {
        const toPlayerCross =
          (this.player.x - enemy.x) * vectors.cross.x + (this.player.y - enemy.y) * vectors.cross.y;
        alongVelocity = speed * Math.max(0.15, 1 - enemy.age);
        crossVelocity = Math.max(-160, Math.min(160, toPlayerCross * 3)) * speedScale;
      } else {
        alongVelocity = 560 * speedScale;
      }
    } else if (enemy.flight === 'ambush') {
      // flightA/flightB: the hold point (along, cross). Rush in, hover and shoot, then charge out.
      const holdTime = 4.2;
      if (enemy.age < holdTime) {
        const coords = getAlongAndCrossCoordinates(this.blueprint.orientation, this.bounds, enemy.x, enemy.y);
        const sway = Math.sin(enemy.age * 2.4 + enemy.phaseOffset) * 14;
        // Along coordinates grow away from the player; along velocity points toward the player.
        alongVelocity = (coords.along - enemy.flightA) * 2.6;
        crossVelocity = (enemy.flightB + sway - coords.cross) * 2.6;
      } else {
        alongVelocity = speed * 1.8;
      }
    }

    const vx = vectors.scroll.x * alongVelocity + vectors.cross.x * crossVelocity;
    const vy = vectors.scroll.y * alongVelocity + vectors.cross.y * crossVelocity;
    enemy.x += vx * dt;
    enemy.y += vy * dt;
    if (faceHeading) {
      this.faceEnemyToward(enemy, vx, vy, vectors);
    } else {
      enemy.turnAngle = 0;
    }
  }

  /** Turn the sprite (drawn facing the scroll direction) to face its actual heading. */
  private faceEnemyToward(
    enemy: EnemyEntity,
    vx: number,
    vy: number,
    vectors: ReturnType<typeof getOrientationVectors>
  ): void {
    if (Math.abs(vx) + Math.abs(vy) < 1) {
      return;
    }
    let delta = Math.atan2(vy, vx) - Math.atan2(vectors.scroll.y, vectors.scroll.x);
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    enemy.turnAngle = delta;
  }

  private fireEnemyAttack(enemy: EnemyEntity): void {
    enemy.muzzleFlashTimer = 0.14;
    const angleToPlayer = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
    const speedScale = this.blueprint.enemySpeedMultiplier;
    const fireRateScale = this.blueprint.enemyFireRateMultiplier;

    if (enemy.kind === 'turret') {
      const boltSpeed = 190 * speedScale;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'enemy-orb',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angleToPlayer) * boltSpeed,
        vy: Math.sin(angleToPlayer) * boltSpeed,
        radius: 5,
        damage: 1,
        piercing: false,
        maxLife: 4,
        color: '#fb7185',
      });
      enemy.fireTimer = 1.65 / fireRateScale;
    } else if (enemy.kind === 'carrier') {
      const boltCount = 5;
      const boltSpeed = 165 * speedScale;
      for (let slot = 0; slot < boltCount; slot++) {
        const angle = angleToPlayer + (slot - 2) * 0.24;
        this.spawnProjectile({
          fromPlayer: false,
          kind: 'enemy-orb',
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(angle) * boltSpeed,
          vy: Math.sin(angle) * boltSpeed,
          radius: 5.5,
          damage: 1,
          piercing: false,
          maxLife: 4,
          color: '#f97316',
        });
      }
      enemy.fireTimer = 2.1 / fireRateScale;
    } else if (enemy.kind === 'sniper') {
      // A single fast, well-aimed bolt after a long wind-up.
      const boltSpeed = 400 * speedScale;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'enemy-orb',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angleToPlayer) * boltSpeed,
        vy: Math.sin(angleToPlayer) * boltSpeed,
        radius: 4,
        damage: 1,
        piercing: false,
        maxLife: 3,
        color: '#67e8f9',
      });
      enemy.fireTimer = 2.6 / fireRateScale;
    } else if (enemy.kind === 'gunship') {
      // Two turret mounts: a 3-way spread from each.
      const boltSpeed = 170 * speedScale;
      const vectors = getOrientationVectors(this.blueprint.orientation);
      for (const side of [-1, 1]) {
        const mountX = enemy.x + vectors.cross.x * side * 22;
        const mountY = enemy.y + vectors.cross.y * side * 22;
        const aim = Math.atan2(this.player.y - mountY, this.player.x - mountX);
        for (let slot = -1; slot <= 1; slot++) {
          this.spawnProjectile({
            fromPlayer: false,
            kind: 'enemy-orb',
            x: mountX,
            y: mountY,
            vx: Math.cos(aim + slot * 0.2) * boltSpeed,
            vy: Math.sin(aim + slot * 0.2) * boltSpeed,
            radius: 5,
            damage: 1,
            piercing: false,
            maxLife: 4.5,
            color: '#f43f5e',
          });
        }
      }
      enemy.fireTimer = 1.5 / fireRateScale;
    } else if (enemy.kind === 'bomber' || enemy.kind === 'mine-layer') {
      const mineSpeed = (enemy.kind === 'mine-layer' ? 55 : 95) * speedScale;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'mine',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angleToPlayer) * mineSpeed,
        vy: Math.sin(angleToPlayer) * mineSpeed,
        radius: 7,
        damage: 1,
        piercing: false,
        maxLife: 5,
        color: '#facc15',
      });
      enemy.fireTimer = 1.9 / fireRateScale;
    } else {
      const boltSpeed = 175 * speedScale;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'enemy-orb',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angleToPlayer) * boltSpeed,
        vy: Math.sin(angleToPlayer) * boltSpeed,
        radius: 4.5,
        damage: 1,
        piercing: false,
        maxLife: 4,
        color: '#f43f5e',
      });
      enemy.fireTimer = 1.85 / fireRateScale;
    }
  }

  private hasActiveBossTurrets(): boolean {
    if (!this.boss.active) {
      return false;
    }
    return this.boss.turrets.some((turret) => !turret.destroyed);
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss.active) {
      return;
    }

    boss.age += dt;
    boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
    boss.escortCooldown = Math.max(0, boss.escortCooldown - dt);

    const healthRatio = boss.health / boss.maxHealth;
    const nextPhase: 1 | 2 | 3 = healthRatio > 0.66 ? 1 : healthRatio > 0.33 ? 2 : 3;
    const enteredNewPhase = nextPhase > boss.phase;
    if (enteredNewPhase) {
      boss.phase = nextPhase;
      this.triggerBossPhaseShift(nextPhase);
    }

    const vectors = getOrientationVectors(this.blueprint.orientation);
    const { crossLength } = getAxisLengths(this.blueprint.orientation, this.bounds);
    const isTutorialBoss = this.phase === 'TUTORIAL';
    const difficultySpeedScale = isTutorialBoss ? 1 : this.blueprint.enemySpeedMultiplier;
    const swayAmplitude = Math.min(112, crossLength * 0.28);
    const baseSwayFrequency = boss.phase === 3 ? 2.15 : boss.phase === 2 ? 1.55 : 1.15;
    const swayFrequency = baseSwayFrequency * (0.85 + difficultySpeedScale * 0.15);
    const swayOffset = Math.sin(boss.age * swayFrequency) * swayAmplitude;

    const surgeAmplitude = boss.phase === 3 ? 0.08 : boss.phase === 2 ? 0.055 : 0.035;
    const alongRatio = 0.77 - Math.sin(boss.age * (swayFrequency * 0.65)) * surgeAmplitude;
    const anchorPoint = toWorldPoint(this.blueprint.orientation, this.bounds, alongRatio, 0.5);
    const topHudMargin =
      isTutorialBoss ? TUTORIAL_BANNER_HEIGHT + 64 : CANVAS_HUD_HEIGHT + 64;
    const minBossX = 52;
    const maxBossX = Math.max(minBossX, this.bounds.width - 52);
    const maxBossY = Math.max(topHudMargin, this.bounds.height - 64);
    boss.targetX = Math.max(minBossX, Math.min(maxBossX, anchorPoint.x + vectors.cross.x * swayOffset));
    boss.targetY = Math.max(topHudMargin, Math.min(maxBossY, anchorPoint.y + vectors.cross.y * swayOffset));

    const moveResponsiveness = (boss.phase === 3 ? 3.8 : boss.phase === 2 ? 3.1 : 2.6) * difficultySpeedScale;
    const easing = Math.min(1, dt * moveResponsiveness);
    boss.x += (boss.targetX - boss.x) * easing;
    boss.y += (boss.targetY - boss.y) * easing;
    this.syncBossTurretPositions();

    const isStillWarning = this.bossWarningTimer > 0.4;
    if (isStillWarning) {
      return;
    }

    this.updateBossTurrets(dt);
    this.updateBossCoreAttacks(dt);
  }

  private triggerBossPhaseShift(phase: 1 | 2 | 3): void {
    const boss = this.boss;
    this.screenShake = Math.max(this.screenShake, phase === 3 ? 10 : 7);
    this.audio.playBossWarning();
    this.spawnSpriteExplosion('shrapnel', boss.x - 24, boss.y - 16, 78);
    this.spawnSpriteExplosion('plasma-magenta', boss.x + 22, boss.y + 16, 82, 0.07);
    const isTutorialBoss = this.phase === 'TUTORIAL';
    this.fireBossRadialRing(isTutorialBoss ? 8 : phase === 3 ? 16 : 12, isTutorialBoss ? 165 : 210 + phase * 18, '#e879f9');
    boss.attackTimer = isTutorialBoss ? 1.2 : 0.45;
  }

  private syncBossTurretPositions(): void {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const turrets = this.boss.turrets;

    for (let index = 0; index < turrets.length; index++) {
      const turret = turrets[index];
      turret.worldX =
        this.boss.x +
        vectors.forward.x * turret.offsetAlong +
        vectors.cross.x * turret.offsetCross;
      turret.worldY =
        this.boss.y +
        vectors.forward.y * turret.offsetAlong +
        vectors.cross.y * turret.offsetCross;
    }
  }

  private updateBossTurrets(dt: number): void {
    const turrets = this.boss.turrets;
    const isTutorialBoss = this.phase === 'TUTORIAL';
    const stageBoost = Math.min(0.25, (this.blueprint.stageNumber - 1) * 0.06);
    const speedScale = isTutorialBoss ? 1 : this.blueprint.enemySpeedMultiplier;
    const fireRateScale = isTutorialBoss ? 1 : this.blueprint.enemyFireRateMultiplier;
    const shotSpeed = isTutorialBoss
      ? 165
      : (225 + this.boss.phase * 18 + (this.blueprint.stageNumber - 1) * 14) * speedScale;

    for (let index = 0; index < turrets.length; index++) {
      const turret = turrets[index];
      if (turret.destroyed) {
        continue;
      }

      turret.hitFlashTimer = Math.max(0, turret.hitFlashTimer - dt);
      turret.muzzleFlashTimer = Math.max(0, turret.muzzleFlashTimer - dt);
      turret.fireTimer -= dt;

      if (turret.fireTimer <= 0) {
        turret.muzzleFlashTimer = 0.16;
        const aimAngle = Math.atan2(this.player.y - turret.worldY, this.player.x - turret.worldX);
        const fan = isTutorialBoss
          ? [0]
          : this.boss.phase === 3
            ? [-0.32, -0.16, 0, 0.16, 0.32]
            : this.boss.phase === 2
              ? [-0.22, 0, 0.22]
              : [-0.14, 0, 0.14];

        for (let slot = 0; slot < fan.length; slot++) {
          const angle = aimAngle + fan[slot];
          this.spawnProjectile({
            fromPlayer: false,
            kind: 'enemy-orb',
            x: turret.worldX,
            y: turret.worldY,
            vx: Math.cos(angle) * shotSpeed,
            vy: Math.sin(angle) * shotSpeed,
            radius: 5.5,
            damage: 1,
            piercing: false,
            maxLife: 4.5,
            color: '#fb923c',
          });
        }

        const baseCooldown = isTutorialBoss
          ? 1.65
          : this.boss.phase === 3
            ? 0.78
            : this.boss.phase === 2
              ? 0.98
              : 1.18;
        turret.fireTimer = Math.max(0.48, (baseCooldown - stageBoost) / fireRateScale);
      }
    }
  }

  private updateBossCoreAttacks(dt: number): void {
    const boss = this.boss;
    const isTutorialBoss = this.phase === 'TUTORIAL';
    const stageSpeedBonus = (this.blueprint.stageNumber - 1) * 14;
    const speedScale = isTutorialBoss ? 1 : this.blueprint.enemySpeedMultiplier;
    const fireRateScale = isTutorialBoss ? 1 : this.blueprint.enemyFireRateMultiplier;

    if (isTutorialBoss) {
      boss.attackTimer -= dt;
      if (boss.attackTimer > 0) {
        return;
      }

      const useSpread = boss.attackPatternIndex % 2 === 0;
      boss.attackPatternIndex++;
      if (useSpread) {
        this.fireBossAimedSpread(3, 175, '#fb7185');
      } else {
        this.fireBossRadialRing(8, 155, '#f43f5e', boss.age * 0.7);
      }
      boss.attackTimer = 1.65;
      return;
    }

    if (boss.beamChargeTimer > 0) {
      boss.beamChargeTimer -= dt;
      if (boss.beamChargeTimer <= 0) {
        boss.beamActiveTimer = boss.phase === 3 ? 1.25 : 1.05;
        this.screenShake = Math.max(this.screenShake, 7);
        this.audio.playWaveCannon();
      }
      return;
    }

    if (boss.beamActiveTimer > 0) {
      boss.beamActiveTimer -= dt;
      boss.beamAngle += boss.beamSweepRate * dt;
      this.checkBossBeamHit();

      const isEnragedSweepPulse =
        boss.phase === 3 && Math.floor((boss.beamActiveTimer + dt) * 3) !== Math.floor(boss.beamActiveTimer * 3);
      if (isEnragedSweepPulse) {
        this.fireBossAimedSpread(3, (230 + stageSpeedBonus) * speedScale, '#f43f5e');
      }
      return;
    }

    if (boss.spiralBurstsRemaining > 0) {
      boss.spiralTickTimer -= dt;
      if (boss.spiralTickTimer <= 0) {
        const armCount = boss.phase === 3 ? 8 : boss.phase === 2 ? 6 : 5;
        const speed = (205 + boss.phase * 16 + stageSpeedBonus) * speedScale;
        const spinDirection = boss.attackPatternIndex % 2 === 0 ? 1 : -1;
        boss.spiralAngle += 0.24 * spinDirection;
        this.fireBossRadialRing(armCount, speed, '#f43f5e', boss.spiralAngle);
        boss.spiralBurstsRemaining--;
        boss.spiralTickTimer = (boss.phase === 3 ? 0.13 : 0.16) / fireRateScale;
      }
      return;
    }

    boss.attackTimer -= dt;
    if (boss.attackTimer > 0) {
      return;
    }

    const patternSlot = boss.attackPatternIndex % 4;
    boss.attackPatternIndex++;

    if (patternSlot === 0) {
      boss.spiralBurstsRemaining = 5 + boss.phase * 2;
      boss.spiralTickTimer = 0;
      boss.spiralAngle = boss.age;
    } else if (patternSlot === 1) {
      const fanCount = boss.phase === 3 ? 9 : boss.phase === 2 ? 7 : 5;
      this.fireBossAimedSpread(fanCount, (240 + boss.phase * 18 + stageSpeedBonus) * speedScale, '#fb7185');
      this.deployBossFlankingMines(boss.phase + 1);
    } else if (patternSlot === 2) {
      this.beginBossSweepingBeam();
    } else {
      const ringCount = boss.phase === 3 ? 18 : boss.phase === 2 ? 14 : 10;
      this.fireBossRadialRing(ringCount, (185 + stageSpeedBonus) * speedScale, '#f43f5e', boss.age * 0.9);
      this.fireBossRadialRing(
        ringCount,
        (245 + stageSpeedBonus) * speedScale,
        '#fb923c',
        boss.age * 0.9 + Math.PI / ringCount
      );
      if (boss.escortCooldown <= 0) {
        this.deployBossEscorts();
        boss.escortCooldown = boss.phase === 3 ? 6.5 : 8.5;
      }
    }

    const allTurretsDestroyed = !this.hasActiveBossTurrets();
    const furyMultiplier = allTurretsDestroyed ? 0.78 : 1;
    const baseDelay = boss.phase === 3 ? 0.68 : boss.phase === 2 ? 0.95 : 1.25;
    boss.attackTimer = Math.max(
      0.38,
      ((baseDelay - (this.blueprint.stageNumber - 1) * 0.08) * furyMultiplier) / fireRateScale
    );
  }

  private beginBossSweepingBeam(): void {
    const boss = this.boss;
    const angleToPlayer = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    const sweepDirection = boss.attackPatternIndex % 2 === 0 ? 1 : -1;
    const leadOffset = 0.34 * sweepDirection;

    boss.beamAngle = angleToPlayer - leadOffset;
    boss.beamSweepRate = (boss.phase === 3 ? 0.68 : 0.56) * sweepDirection;
    boss.beamChargeTimer = boss.phase === 3 ? 0.72 : 0.85;
  }

  private fireBossRadialRing(
    count: number,
    speed: number,
    color: string,
    angleOffset = 0
  ): void {
    const boss = this.boss;
    for (let index = 0; index < count; index++) {
      const angle = angleOffset + (index / count) * Math.PI * 2;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'enemy-orb',
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 5.5,
        damage: 1,
        piercing: false,
        maxLife: 5,
        color,
      });
    }
  }

  private fireBossAimedSpread(count: number, speed: number, color: string): void {
    const boss = this.boss;
    const aimAngle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    const spreadStep = 0.16;
    const halfSpan = ((count - 1) * spreadStep) / 2;

    for (let index = 0; index < count; index++) {
      const angle = aimAngle - halfSpan + index * spreadStep;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'enemy-orb',
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 5.5,
        damage: 1,
        piercing: false,
        maxLife: 4.5,
        color,
      });
    }
  }

  private deployBossFlankingMines(mineCount: number): void {
    const boss = this.boss;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const baseAngle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);

    for (let index = 0; index < mineCount; index++) {
      const offsetRatio = mineCount === 1 ? 0 : index / (mineCount - 1) - 0.5;
      const launchAngle = baseAngle + offsetRatio * 1.1;
      const launchSpeed = 105 + Math.abs(offsetRatio) * 45;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'mine',
        x: boss.x + vectors.cross.x * offsetRatio * 70,
        y: boss.y + vectors.cross.y * offsetRatio * 70,
        vx: Math.cos(launchAngle) * launchSpeed,
        vy: Math.sin(launchAngle) * launchSpeed,
        radius: 7.5,
        damage: 1,
        piercing: false,
        maxLife: 5.5,
        color: '#facc15',
      });
    }
  }

  private deployBossEscorts(): void {
    const activeEnemyCount = this.pools.enemies.active.length;
    if (activeEnemyCount >= 4) {
      return;
    }

    const boss = this.boss;
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const escortSides = [-1, 1];

    for (let index = 0; index < escortSides.length; index++) {
      const side = escortSides[index];
      const spawnX = boss.x + vectors.cross.x * side * 74 - vectors.forward.x * 18;
      const spawnY = boss.y + vectors.cross.y * side * 74 - vectors.forward.y * 18;
      const escortKind: EnemyKind = boss.phase >= 2 ? 'interceptor' : 'drone';
      this.spawnEnemy(escortKind, spawnX, spawnY, index * 1.2, false);
    }
  }

  private checkBossBeamHit(): void {
    const dx = this.player.x - this.boss.x;
    const dy = this.player.y - this.boss.y;
    const dirX = Math.cos(this.boss.beamAngle);
    const dirY = Math.sin(this.boss.beamAngle);
    const alongDot = dx * dirX + dy * dirY;

    if (alongDot < 0) {
      return;
    }

    const perpendicularDistance = Math.abs(dx * dirY - dy * dirX);
    const isRolling = this.player.barrelRollTimer > 0;
    const hitRadius = isRolling ? BARREL_ROLL_DEFLECT_RADIUS + 10 : this.player.radius + 10;
    const hitBeam = perpendicularDistance < hitRadius;
    if (!hitBeam) {
      return;
    }

    if (isRolling) {
      this.deflectBossBeam(dirX, dirY);
      return;
    }

    const isPlayerVulnerable = this.player.invulnerabilityTimer <= 0;
    if (isPlayerVulnerable) {
      this.damagePlayer();
    }
  }

  private deflectBossBeam(beamDirX: number, beamDirY: number): void {
    if (this.bossBeamDeflectCooldown > 0) {
      return;
    }

    this.bossBeamDeflectCooldown = 0.085;
    const returnAngle = this.resolveDeflectionAngle(
      this.player.x,
      this.player.y,
      -beamDirX,
      -beamDirY
    );
    const speed = 680;
    const spawnX = this.player.x + Math.cos(returnAngle) * (BARREL_ROLL_DEFLECT_RADIUS + 4);
    const spawnY = this.player.y + Math.sin(returnAngle) * (BARREL_ROLL_DEFLECT_RADIUS + 4);

    this.spawnProjectile({
      fromPlayer: true,
      deflected: true,
      kind: 'laser',
      x: spawnX,
      y: spawnY,
      vx: Math.cos(returnAngle) * speed,
      vy: Math.sin(returnAngle) * speed,
      radius: 6.5,
      damage: 30,
      piercing: false,
      maxLife: 1.8,
      color: '#67e8f9',
    });

    this.particleSystem.emitWeaponImpact(
      spawnX,
      spawnY,
      Math.cos(returnAngle) * speed,
      Math.sin(returnAngle) * speed,
      '#67e8f9',
      1.5
    );
    this.spawnSpriteExplosion('hit-shield', spawnX, spawnY, 38);
    this.audio.playDeflect();
    if (this.phase === 'PLAYING') {
      this.stageDeflections++;
      this.stageDeflectScore += 40;
      this.addScore(40, spawnX, spawnY);
    }
  }

  private updateProjectiles(dt: number): void {
    const { width, height } = this.bounds;
    const margin = 48;
    const projectiles = this.pools.projectiles.active;

    for (let index = projectiles.length - 1; index >= 0; index--) {
      const shot = projectiles[index];
      shot.life += dt;

      if (shot.kind === 'missile') {
        this.steerHomingMissile(shot, dt);
        const speed = Math.hypot(shot.vx, shot.vy) || 1;
        this.particleSystem.emitEngineTrail(
          shot.x,
          shot.y,
          -shot.vx / speed,
          -shot.vy / speed,
          '#a855f7',
          '#fef08a',
          64,
          1.2,
          2.2
        );
      } else if (shot.kind === 'wave') {
        const speed = Math.hypot(shot.vx, shot.vy) || 1;
        this.particleSystem.emitEngineTrail(
          shot.x,
          shot.y,
          -shot.vx / speed,
          -shot.vy / speed,
          '#facc15',
          '#ffffff',
          95,
          shot.radius * 0.35,
          3.4
        );
      } else if (shot.deflected) {
        const speed = Math.hypot(shot.vx, shot.vy) || 1;
        this.particleSystem.emitEngineTrail(
          shot.x,
          shot.y,
          -shot.vx / speed,
          -shot.vy / speed,
          '#67e8f9',
          '#ffffff',
          90,
          1.4,
          2.6
        );
      }

      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;

      const isExpired = shot.life >= shot.maxLife;
      const isOutOfBounds =
        shot.x < -margin ||
        shot.x > width + margin ||
        shot.y < -margin ||
        shot.y > height + margin;

      if (isExpired || isOutOfBounds) {
        this.pools.projectiles.releaseAt(index);
      }
    }
  }

  private steerHomingMissile(shot: ProjectileEntity, dt: number): void {
    let targetX = 0;
    let targetY = 0;
    let bestDistanceSq = Number.POSITIVE_INFINITY;
    let foundTarget = false;
    const enemies = this.pools.enemies.active;

    for (let index = 0; index < enemies.length; index++) {
      const enemy = enemies[index];
      const dx = enemy.x - shot.x;
      const dy = enemy.y - shot.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistanceSq) {
        bestDistanceSq = distSq;
        targetX = enemy.x;
        targetY = enemy.y;
        foundTarget = true;
      }
    }

    if (!foundTarget && this.boss.active) {
      targetX = this.boss.x;
      targetY = this.boss.y;
      foundTarget = true;
    }

    if (!foundTarget) {
      return;
    }

    const desiredAngle = Math.atan2(targetY - shot.y, targetX - shot.x);
    const speed = Math.hypot(shot.vx, shot.vy) || 340;
    const currentAngle = Math.atan2(shot.vy, shot.vx);
    let deltaAngle = desiredAngle - currentAngle;

    while (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
    while (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;

    const maxTurn = 6.2 * dt;
    const nextAngle = currentAngle + Math.max(-maxTurn, Math.min(maxTurn, deltaAngle));
    shot.vx = Math.cos(nextAngle) * speed;
    shot.vy = Math.sin(nextAngle) * speed;
  }

  private updatePowerUps(dt: number): void {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    const { width, height } = this.bounds;
    const isTutorialMode = this.phase === 'TUTORIAL';

    for (let index = this.powerUps.length - 1; index >= 0; index--) {
      const item = this.powerUps[index];
      item.age += dt;
      if (isTutorialMode) {
        item.y += Math.sin(item.age * 3.4 + index) * 10 * dt;
        continue;
      }

      item.x += (item.vx + vectors.scroll.x * 42) * dt;
      item.y += (item.vy + vectors.scroll.y * 42) * dt;

      const isOffScreen =
        item.x < -30 || item.x > width + 30 || item.y < -30 || item.y > height + 30;
      if (isOffScreen) {
        const lastIndex = this.powerUps.length - 1;
        if (index !== lastIndex) {
          this.powerUps[index] = this.powerUps[lastIndex];
        }
        this.powerUps.pop();
      }
    }
  }


  private updateExplosions(dt: number): void {
    const explosions = this.pools.explosions.active;
    for (let index = explosions.length - 1; index >= 0; index--) {
      const explosion = explosions[index];
      if (explosion.delay > 0) {
        explosion.delay -= dt;
        continue;
      }

      explosion.age += dt;
      if (explosion.age >= explosion.duration) {
        this.pools.explosions.releaseAt(index);
      }
    }
  }

  private resolveCollisions(): void {
    this.resolveProjectileCollisions();
    if (!this.isActiveFlightPhase()) {
      return;
    }

    this.resolvePlayerContactCollisions();
    if (!this.isActiveFlightPhase()) {
      return;
    }

    this.resolvePowerUpPickups();
    this.resolveWingmanCollisionsAll();
  }

  private resolveProjectileCollisions(): void {
    const projectiles = this.pools.projectiles.active;

    for (let index = projectiles.length - 1; index >= 0; index--) {
      if (!this.isActiveFlightPhase()) {
        return;
      }

      if (index >= projectiles.length) {
        continue;
      }

      const shot = projectiles[index];
      if (!shot) {
        continue;
      }

      if (shot.fromPlayer) {
        const tutorialStepBefore = this.tutorialState.stepIndex;
        const hitConsumed = this.testPlayerShotAgainstTargets(shot);
        if (!this.isActiveFlightPhase() || this.hasTutorialStepChanged(tutorialStepBefore)) {
          return;
        }
        if (hitConsumed) {
          this.pools.projectiles.releaseAt(index);
        }
        continue;
      }

      const isBarrelRolling = this.player.barrelRollTimer > 0;
      if (isBarrelRolling) {
        const deflectRadius = shot.radius + BARREL_ROLL_DEFLECT_RADIUS;
        const playerDistSq = this.distanceSq(shot.x, shot.y, this.player.x, this.player.y);
        if (playerDistSq <= deflectRadius * deflectRadius) {
          this.deflectEnemyProjectile(shot);
          continue;
        }
      }

      if (this.player.hasForcePod) {
        const podDistSq = this.distanceSq(
          shot.x,
          shot.y,
          this.player.forcePodX,
          this.player.forcePodY
        );
        const podBlockRadius = shot.radius + 14;
        if (podDistSq <= podBlockRadius * podBlockRadius) {
          this.particleSystem.emitWeaponImpact(shot.x, shot.y, shot.vx, shot.vy, '#f97316', 1);
          this.spawnSpriteExplosion('hit-spark', shot.x, shot.y, 28);
          this.pools.projectiles.releaseAt(index);
          continue;
        }
      }

      const blockedByBitDrone = this.tryInterceptProjectileWithBitDrones(shot);
      if (blockedByBitDrone) {
        this.pools.projectiles.releaseAt(index);
        continue;
      }

      const playerDistSq = this.distanceSq(shot.x, shot.y, this.player.x, this.player.y);
      const hitRadius = shot.radius + this.player.radius;
      const hitPlayer = playerDistSq <= hitRadius * hitRadius;

      if (hitPlayer) {
        this.pools.projectiles.releaseAt(index);
        this.damagePlayer();
      }
    }
  }

  private deflectEnemyProjectile(shot: ProjectileEntity): void {
    const incomingSpeed = Math.hypot(shot.vx, shot.vy) || 180;
    const reverseX = -shot.vx / incomingSpeed;
    const reverseY = -shot.vy / incomingSpeed;
    const outwardDx = shot.x - this.player.x;
    const outwardDy = shot.y - this.player.y;
    const outwardLen = Math.hypot(outwardDx, outwardDy) || 1;
    const blendedX = reverseX * 0.72 + (outwardDx / outwardLen) * 0.28;
    const blendedY = reverseY * 0.72 + (outwardDy / outwardLen) * 0.28;

    const returnAngle = this.resolveDeflectionAngle(shot.x, shot.y, blendedX, blendedY);
    const returnSpeed = Math.max(460, incomingSpeed * 1.65);

    shot.fromPlayer = true;
    shot.deflected = true;
    shot.damage = shot.kind === 'mine' ? 48 : 32;
    shot.vx = Math.cos(returnAngle) * returnSpeed;
    shot.vy = Math.sin(returnAngle) * returnSpeed;
    shot.x = this.player.x + Math.cos(returnAngle) * (BARREL_ROLL_DEFLECT_RADIUS + shot.radius + 4);
    shot.y = this.player.y + Math.sin(returnAngle) * (BARREL_ROLL_DEFLECT_RADIUS + shot.radius + 4);
    shot.color = shot.kind === 'mine' ? '#fde047' : '#67e8f9';
    shot.life = 0;
    shot.maxLife = 2.4;

    this.particleSystem.emitWeaponImpact(shot.x, shot.y, shot.vx, shot.vy, '#67e8f9', 1.45);
    this.spawnSpriteExplosion('hit-shield', shot.x, shot.y, 38);
    this.audio.playDeflect();
    if (this.phase === 'PLAYING') {
      this.stageDeflections++;
      this.stageDeflectScore += 50;
      this.addScore(50, shot.x, shot.y);
    }
  }

  private resolveDeflectionAngle(
    originX: number,
    originY: number,
    preferredDirX: number,
    preferredDirY: number
  ): number {
    const dirLen = Math.hypot(preferredDirX, preferredDirY) || 1;
    const baseDirX = preferredDirX / dirLen;
    const baseDirY = preferredDirY / dirLen;
    const baseAngle = Math.atan2(baseDirY, baseDirX);

    let bestAngle = baseAngle;
    let bestScore = Number.POSITIVE_INFINITY;
    const minConeCos = 0.7;

    const considerTarget = (targetX: number, targetY: number): void => {
      const dx = targetX - originX;
      const dy = targetY - originY;
      const dist = Math.hypot(dx, dy);
      if (dist < 18) {
        return;
      }
      const alignment = (dx * baseDirX + dy * baseDirY) / dist;
      if (alignment < minConeCos) {
        return;
      }
      const weightedDist = dist * (1.35 - alignment * 0.35);
      if (weightedDist < bestScore) {
        bestScore = weightedDist;
        bestAngle = Math.atan2(dy, dx);
      }
    };

    const enemies = this.pools.enemies.active;
    for (let index = 0; index < enemies.length; index++) {
      const enemy = enemies[index];
      considerTarget(enemy.x, enemy.y);
    }

    if (this.boss.active) {
      for (let index = 0; index < this.boss.turrets.length; index++) {
        const turret = this.boss.turrets[index];
        if (!turret.destroyed) {
          considerTarget(turret.worldX, turret.worldY);
        }
      }
      considerTarget(this.boss.x, this.boss.y);
    }

    return bestAngle;
  }

  private tryInterceptProjectileWithBitDrones(shot: ProjectileEntity): boolean {
    const bitDrones = this.player.bitDrones;
    for (let index = 0; index < bitDrones.length; index++) {
      const drone = bitDrones[index];
      const interceptRadius = shot.radius + (drone.kind === 'shield' ? 16 : 11);
      const distSq = this.distanceSq(shot.x, shot.y, drone.x, drone.y);
      if (distSq <= interceptRadius * interceptRadius) {
        const sparkColor = drone.kind === 'shield' ? '#22d3ee' : '#fb7185';
        this.particleSystem.emitWeaponImpact(shot.x, shot.y, shot.vx, shot.vy, sparkColor, 1.15);
        this.spawnSpriteExplosion('hit-shield', shot.x, shot.y, 32);
        this.audio.playEnemyHit();
        return true;
      }
    }

    return false;
  }

  private testPlayerShotAgainstTargets(shot: ProjectileEntity): boolean {
    const enemies = this.pools.enemies.active;
    const tracksAccuracy = this.phase === 'PLAYING' && !shot.deflected;

    for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
      const enemy = enemies[enemyIndex];
      if (!enemy) {
        continue;
      }

      const combinedRadius = shot.radius + enemy.radius;
      const isHit =
        this.distanceSq(shot.x, shot.y, enemy.x, enemy.y) <= combinedRadius * combinedRadius;

      if (!isHit) {
        continue;
      }

      if (tracksAccuracy) {
        this.difficultyScaler.recordShotHit();
      }

      // The shield-bearer's plate soaks shots from the front; the wave cannon and shots from behind get through.
      const hitsShieldPlate =
        enemy.kind === 'shield-bearer' && shot.kind !== 'wave' && this.isShotFromFront(enemy, shot);
      enemy.health -= hitsShieldPlate ? shot.damage * 0.25 : shot.damage;
      enemy.hitFlashTimer = 0.08;
      const isEnergyShot = shot.kind === 'laser' || shot.kind === 'wave' || shot.deflected;
      const impactIntensity = shot.kind === 'wave' ? 1.8 : isEnergyShot ? 1.25 : 0.95;
      this.particleSystem.emitWeaponImpact(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        shot.color,
        impactIntensity
      );
      this.spawnSpriteExplosion(
        isEnergyShot ? 'hit-shield' : 'hit-spark',
        shot.x,
        shot.y,
        isEnergyShot ? 34 : 28
      );

      if (enemy.health <= 0) {
        const tutorialStepBefore = this.tutorialState.stepIndex;
        this.destroyEnemy(enemyIndex);
        if (this.hasTutorialStepChanged(tutorialStepBefore)) {
          return false;
        }
      } else {
        this.audio.playEnemyHit();
      }

      if (!shot.piercing) {
        return true;
      }
    }

    if (!this.boss.active) {
      return false;
    }

    for (let turretIndex = 0; turretIndex < this.boss.turrets.length; turretIndex++) {
      const turret = this.boss.turrets[turretIndex];
      if (turret.destroyed) {
        continue;
      }

      const turretRadius = shot.radius + turret.radius;
      const hitTurret =
        this.distanceSq(shot.x, shot.y, turret.worldX, turret.worldY) <=
        turretRadius * turretRadius;

      if (hitTurret) {
        if (tracksAccuracy) {
          this.difficultyScaler.recordShotHit();
        }
        turret.health -= shot.damage;
        turret.hitFlashTimer = 0.08;
        this.particleSystem.emitWeaponImpact(shot.x, shot.y, shot.vx, shot.vy, '#f59e0b', 1.2);
        this.spawnSpriteExplosion('hit-spark', shot.x, shot.y, 32);

        if (turret.health <= 0) {
          turret.destroyed = true;
          if (this.phase === 'PLAYING') {
            this.stageTurretsDestroyed++;
            this.stageTurretScore += 600;
          }
          this.addScore(600, turret.worldX, turret.worldY);
          this.spawnExplosion(turret.worldX, turret.worldY, '#f97316', 14);
          this.spawnSpriteExplosion('mega', turret.worldX, turret.worldY, 96);
          this.screenShake = Math.max(this.screenShake, 7);
          this.audio.playExplosion(true);
        } else {
          this.audio.playEnemyHit();
        }

        if (!shot.piercing) {
          return true;
        }
      }
    }

    const coreRadius = shot.radius + this.boss.radius;
    const hitCore =
      this.distanceSq(shot.x, shot.y, this.boss.x, this.boss.y) <= coreRadius * coreRadius;

    if (hitCore) {
      if (tracksAccuracy) {
        this.difficultyScaler.recordShotHit();
      }
      const isTutorialBoss = this.phase === 'TUTORIAL';
      const isWaveShot = shot.kind === 'wave';
      const isCoreArmored = !isTutorialBoss && this.hasActiveBossTurrets();

      if (isTutorialBoss && !isWaveShot) {
        const waveThreshold = 60;
        const chipDamage = shot.damage * 0.25;
        this.boss.health = Math.max(waveThreshold, this.boss.health - chipDamage);
        this.boss.hitFlashTimer = 0.04;
        this.particleSystem.emitWeaponImpact(shot.x, shot.y, shot.vx, shot.vy, '#38bdf8', 0.9);
        this.spawnSpriteExplosion('hit-shield', shot.x, shot.y, 32);
        this.audio.playEnemyHit();
        return !shot.piercing;
      }

      const appliedDamage = isTutorialBoss
        ? shot.damage * 2.3
        : isCoreArmored
          ? shot.damage * 0.45
          : shot.damage;
      this.boss.health -= appliedDamage;
      this.boss.hitFlashTimer = isCoreArmored ? 0.04 : 0.08;
      this.particleSystem.emitWeaponImpact(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        isCoreArmored ? '#38bdf8' : '#fef08a',
        isWaveShot ? 2 : 1.15
      );
      const isEnergyShot = shot.kind === 'laser' || isWaveShot;
      const impactKind: ExplosionKind = isWaveShot
        ? 'shockwave'
        : isCoreArmored || isEnergyShot
          ? 'hit-shield'
          : 'hit-spark';
      this.spawnSpriteExplosion(impactKind, shot.x, shot.y, isWaveShot ? 72 : 34);

      if (this.boss.health <= 0) {
        this.defeatBoss();
        return false;
      }

      this.audio.playEnemyHit();
      return !shot.piercing;
    }

    return false;
  }

  private resolvePlayerContactCollisions(): void {
    const enemies = this.pools.enemies.active;

    for (let index = enemies.length - 1; index >= 0; index--) {
      if (!this.isActiveFlightPhase()) {
        return;
      }

      const enemy = enemies[index];
      if (!enemy) {
        continue;
      }

      const combinedRadius = this.player.radius + enemy.radius - 2;
      const collided =
        this.distanceSq(this.player.x, this.player.y, enemy.x, enemy.y) <=
        combinedRadius * combinedRadius;

      if (collided) {
        const tutorialStepBefore = this.tutorialState.stepIndex;
        enemy.health -= 40;
        if (enemy.health <= 0) {
          this.destroyEnemy(index);
          if (this.hasTutorialStepChanged(tutorialStepBefore)) {
            return;
          }
        }
        this.damagePlayer();
      }
    }

    if (this.phase === 'PLAYING' && this.boss.active) {
      const bossRadius = this.player.radius + this.boss.radius;
      const collidedBoss =
        this.distanceSq(this.player.x, this.player.y, this.boss.x, this.boss.y) <=
        bossRadius * bossRadius;
      if (collidedBoss) {
        this.damagePlayer();
      }
    }
  }

  private resolvePowerUpPickups(): void {
    for (let index = this.powerUps.length - 1; index >= 0; index--) {
      const item = this.powerUps[index];
      if (!item) {
        continue;
      }

      const pickupRadius = this.player.radius + item.radius + 8;
      const collected =
        this.distanceSq(this.player.x, this.player.y, item.x, item.y) <=
        pickupRadius * pickupRadius;

      if (!collected) {
        continue;
      }

      const collectedKind = item.kind;
      const collectedX = item.x;
      const collectedY = item.y;
      const lastIndex = this.powerUps.length - 1;
      if (index !== lastIndex) {
        this.powerUps[index] = this.powerUps[lastIndex];
      }
      this.powerUps.pop();

      const tutorialStepBefore = this.tutorialState.stepIndex;
      this.applyPowerUp(collectedKind);
      this.spawnExplosion(collectedX, collectedY, '#facc15', 10);

      if (this.hasTutorialStepChanged(tutorialStepBefore)) {
        return;
      }
    }
  }

  private resolveEnemyExplosionKind(enemyKind: EnemyKind): ExplosionKind {
    if (enemyKind === 'carrier' || enemyKind === 'bomber') {
      return 'mega';
    }
    if (enemyKind === 'supply-pod') {
      return 'plasma-cyan';
    }
    if (enemyKind === 'interceptor') {
      return Math.random() < 0.65 ? 'plasma-magenta' : 'shrapnel';
    }
    const standardVariants: ExplosionKind[] = ['fireball', 'shrapnel', 'shockwave'];
    return standardVariants[Math.floor(Math.random() * standardVariants.length)];
  }

  private destroyEnemy(index: number): void {
    const enemy = this.pools.enemies.active[index];
    this.enemiesDefeated++;
    this.addScore(enemy.scoreValue, enemy.x, enemy.y - enemy.radius);
    if (this.phase === 'PLAYING') {
      this.stageEnemiesDefeated++;
      this.stageCombatScore += enemy.scoreValue;
      this.difficultyScaler.recordEnemyKill(enemy.age);
    }

    const isHeavyEnemy = enemy.kind === 'carrier' || enemy.kind === 'bomber';
    const explosionKind = this.resolveEnemyExplosionKind(enemy.kind);
    const explosionSize = isHeavyEnemy ? 104 : 66;
    this.spawnSpriteExplosion(explosionKind, enemy.x, enemy.y, explosionSize);
    if (isHeavyEnemy) {
      this.spawnSpriteExplosion('shrapnel', enemy.x + 14, enemy.y - 10, 62, 0.08);
      this.screenShake = Math.max(this.screenShake, 5);
    }

    this.spawnExplosion(enemy.x, enemy.y, '#f97316', isHeavyEnemy ? 14 : 7);
    this.audio.playExplosion(isHeavyEnemy);

    const shouldDropPowerUp =
      this.phase === 'PLAYING' && (enemy.guaranteedDrop || Math.random() < 0.16);
    if (shouldDropPowerUp) {
      this.spawnRandomPowerUp(enemy.x, enemy.y);
    }

    const burstX = enemy.x;
    const burstY = enemy.y;
    const isSplitter = enemy.kind === 'splitter';
    this.pools.enemies.releaseAt(index);
    this.recordTutorialEnemyDestroyed();

    // A splitter breaks into three shards that scatter across the corridor.
    if (isSplitter) {
      for (const spread of [-1, 0, 1]) {
        const shard = this.spawnEnemy('splitter-shard', burstX, burstY, spread, false);
        shard.flightA = spread === 0 ? 0.001 : spread;
      }
    }
  }

  /** True when a player shot is heading into the enemy's nose (against the scroll direction). */
  private isShotFromFront(enemy: EnemyEntity, shot: ProjectileEntity): boolean {
    const vectors = getOrientationVectors(this.blueprint.orientation);
    return shot.vx * vectors.scroll.x + shot.vy * vectors.scroll.y < 0;
  }

  private defeatBoss(): void {
    const bossX = this.boss.x;
    const bossY = this.boss.y;
    this.boss.active = false;
    this.bossWarningTimer = 0;

    if (this.phase === 'TUTORIAL') {
      this.beginTutorialBossDestruction(bossX, bossY);
      return;
    }

    const bossBounty = 2500 + this.blueprint.stageNumber * 1000;
    this.stageBossBounty = bossBounty;
    this.addScore(bossBounty, bossX, bossY, 'large');
    this.spawnExplosion(bossX, bossY, '#facc15', 30);
    this.spawnExplosion(bossX, bossY, '#f97316', 24);

    this.spawnSpriteExplosion('mega', bossX, bossY, 148, 0);
    this.spawnSpriteExplosion('plasma-magenta', bossX - 38, bossY - 22, 98, 0.14);
    this.spawnSpriteExplosion('shrapnel', bossX + 34, bossY - 18, 92, 0.26);
    this.spawnSpriteExplosion('plasma-cyan', bossX + 40, bossY + 24, 102, 0.38);
    this.spawnSpriteExplosion('mega', bossX - 26, bossY + 22, 144, 0.54);
    this.spawnSpriteExplosion('shockwave', bossX, bossY, 154, 0.74);
    this.spawnSpriteExplosion('mega', bossX, bossY, 192, 0.94);

    this.screenShake = 14;
    this.audio.playExplosion(true);

    this.pools.projectiles.releaseAll();
    this.pools.enemies.releaseAll();

    this.stageBossDefeatTimer = 2.05;
    this.stageBossDefeatGraceTimer = 0.75;
    this.stageBossDefeatFinaleTriggered = false;
    this.stageBossDefeatX = bossX;
    this.stageBossDefeatY = bossY;
  }

  private updateStageBossDestruction(dt: number): void {
    if (this.stageBossDefeatTimer > 0) {
      this.stageBossDefeatTimer = Math.max(0, this.stageBossDefeatTimer - dt);

      const shouldTriggerFinale =
        !this.stageBossDefeatFinaleTriggered && this.stageBossDefeatTimer <= 1.1;
      if (shouldTriggerFinale) {
        this.stageBossDefeatFinaleTriggered = true;
        this.screenShake = Math.max(this.screenShake, 16);
        this.audio.playExplosion(true);
        this.spawnExplosion(this.stageBossDefeatX, this.stageBossDefeatY, '#fef08a', 40);
        this.spawnExplosion(this.stageBossDefeatX, this.stageBossDefeatY, '#38bdf8', 22);
      }
      return;
    }

    const explosionsFinished = this.pools.explosions.active.length === 0;
    this.stageBossDefeatGraceTimer = Math.max(0, this.stageBossDefeatGraceTimer - dt);
    if (explosionsFinished || this.stageBossDefeatGraceTimer <= 0) {
      this.stageBossDefeatGraceTimer = 0;
      this.finalizeStageClear();
    }
  }

  private finalizeStageClear(): void {
    const profile = this.difficultyScaler.completeStageAndAdapt();
    const performance = profile.lastMetrics;
    if (performance) {
      const stageTotalScore =
        this.stageCombatScore +
        this.stageTurretScore +
        this.stagePickupScore +
        this.stageDeflectScore +
        this.stageBossBounty;
      this.lastStageClearSummary = {
        stageNumber: this.blueprint.stageNumber,
        combatScore: this.stageCombatScore,
        turretScore: this.stageTurretScore,
        pickupScore: this.stagePickupScore,
        deflectScore: this.stageDeflectScore,
        bossBounty: this.stageBossBounty,
        stageTotalScore,
        stageEnemiesDefeated: this.stageEnemiesDefeated,
        stageTurretsDestroyed: this.stageTurretsDestroyed,
        stagePickupsCollected: this.stagePickupsCollected,
        stageDeflections: this.stageDeflections,
        performance,
      };
    }

    const unlock = recordStageClear(this.pilotProgress, this.blueprint.stageNumber);
    this.pilotProgress = unlock.progress;
    this.newlyUnlockedShips = unlock.newlyUnlocked;
    writeStoredProgress(this.pilotProgress);
    if (unlock.newlyUnlocked.length > 0) {
      this.audio.playPowerUp();
    }

    this.inputController.resetTransientActions();
    this.phase = 'STAGE_CLEAR';
  }

  private beginTutorialBossDestruction(bossX: number, bossY: number): void {
    this.pools.projectiles.releaseAll();
    this.pools.enemies.releaseAll();
    this.spawnExplosion(bossX, bossY, '#facc15', 28);
    this.spawnExplosion(bossX, bossY, '#f97316', 24);

    this.spawnSpriteExplosion('mega', bossX, bossY, 136, 0);
    this.spawnSpriteExplosion('plasma-magenta', bossX - 36, bossY - 24, 96, 0.14);
    this.spawnSpriteExplosion('shrapnel', bossX + 32, bossY - 18, 86, 0.24);
    this.spawnSpriteExplosion('plasma-cyan', bossX + 38, bossY + 24, 98, 0.36);
    this.spawnSpriteExplosion('mega', bossX - 24, bossY + 22, 144, 0.52);
    this.spawnSpriteExplosion('shockwave', bossX, bossY, 148, 0.72);
    this.spawnSpriteExplosion('mega', bossX, bossY, 188, 0.9);

    this.screenShake = 13;
    this.audio.playExplosion(true);

    this.tutorialState.progress = 1;
    this.tutorialState.bossDefeatTimer = 2.0;
    this.tutorialState.bossDefeatFinaleTriggered = false;
    this.tutorialState.bossDefeatX = bossX;
    this.tutorialState.bossDefeatY = bossY;
  }

  private spawnRandomPowerUp(x: number, y: number): void {
    const pool: PowerUpKind[] = ['spread', 'laser', 'homing', 'speed', 'shield', 'force-pod'];
    const canAddCompanionDrone =
      !this.player.hasForcePod || this.player.bitDrones.length < MAX_BIT_DRONES;
    const weightedKind =
      canAddCompanionDrone && Math.random() < 0.34
        ? 'force-pod'
        : pool[Math.floor(Math.random() * pool.length)];

    this.spawnSpecificPowerUp(weightedKind, x, y);
  }

  private spawnSpecificPowerUp(kind: PowerUpKind, x: number, y: number): void {
    this.powerUps.push({
      x,
      y,
      vx: 0,
      vy: 0,
      kind,
      radius: 12,
      age: 0,
    });
  }

  private equipNextBitDrone(): void {
    const bitDrones = this.player.bitDrones;
    if (bitDrones.length >= MAX_BIT_DRONES) {
      return;
    }

    const preferredKind = SHIP_SPECS[this.player.shipId].preferredBitKind;
    const secondaryKind: BitDroneKind = preferredKind === 'shield' ? 'assault' : 'shield';
    const alreadyHasPreferred = bitDrones.some((drone) => drone.kind === preferredKind);
    const nextKind: BitDroneKind = alreadyHasPreferred ? secondaryKind : preferredKind;
    const hasTopSlot = bitDrones.some((drone) => drone.slot === -1);
    const nextSlot: -1 | 1 = hasTopSlot ? 1 : -1;

    bitDrones.push({
      kind: nextKind,
      slot: nextSlot,
      x: this.player.x,
      y: this.player.y,
      muzzleFlashTimer: 0,
    });
  }

  private applyPowerUp(kind: PowerUpKind): void {
    const player = this.player;
    const previousBitCount = player.bitDrones.length;
    this.audio.playPowerUp();
    if (this.phase === 'PLAYING') {
      this.stagePickupsCollected++;
      this.stagePickupScore += 200;
    }
    this.addScore(200, player.x, player.y - 22);

    if (kind === 'spread' || kind === 'laser' || kind === 'homing') {
      const sameWeapon = player.weapon === kind;
      if (sameWeapon) {
        player.weaponLevel = Math.min(PLAYER_MAX_WEAPON_LEVEL, player.weaponLevel + 1);
      } else {
        player.weapon = kind;
      }
    } else if (kind === 'force-pod') {
      if (!player.hasForcePod) {
        player.hasForcePod = true;
        player.forcePodX = player.x;
        player.forcePodY = player.y;
      } else if (player.bitDrones.length < MAX_BIT_DRONES) {
        this.equipNextBitDrone();
      } else {
        player.weaponLevel = Math.min(PLAYER_MAX_WEAPON_LEVEL, player.weaponLevel + 1);
        if (this.phase === 'PLAYING') {
          this.stagePickupScore += 300;
        }
        this.addScore(300, player.x, player.y - 22);
      }
    } else if (kind === 'speed') {
      player.speedLevel = Math.min(PLAYER_MAX_SPEED_LEVEL, player.speedLevel + 1);
    } else if (kind === 'shield') {
      player.hasShield = true;
    }

    this.recordTutorialPowerUpCollected(kind, player.bitDrones.length > previousBitCount);
  }

  private damagePlayer(): void {
    const player = this.player;
    const isProtected = player.invulnerabilityTimer > 0;
    if (isProtected) {
      return;
    }

    if (player.hasShield) {
      player.hasShield = false;
      player.invulnerabilityTimer = 1.2;
      this.screenShake = 6;
      this.spawnExplosion(player.x, player.y, '#22d3ee', 12);
      this.spawnSpriteExplosion('plasma-cyan', player.x, player.y, 74);
      this.audio.playPlayerHit();
      return;
    }

    if (this.phase === 'TUTORIAL') {
      player.invulnerabilityTimer = 1.2;
      player.hitFlashTimer = 0.2;
      this.screenShake = 4;
      this.spawnExplosion(player.x, player.y, '#38bdf8', 10);
      this.spawnSpriteExplosion('hit-shield', player.x, player.y, 52);
      this.audio.playPlayerHit();
      return;
    }

    player.lives--;
    this.difficultyScaler.recordPlayerDeath();
    player.invulnerabilityTimer = 2.0;
    player.hitFlashTimer = 0.25;
    player.weaponLevel = Math.max(1, player.weaponLevel - 1);
    this.screenShake = 10;
    this.spawnExplosion(player.x, player.y, '#ef4444', 18);
    this.spawnSpriteExplosion(player.lives <= 0 ? 'mega' : 'fireball', player.x, player.y, player.lives <= 0 ? 112 : 76);
    this.audio.playPlayerHit();

    const anyWingmanAlive = this.wingmen.some((wingman) => wingman.state.lives > 0);
    if (player.lives <= 0 && !anyWingmanAlive) {
      this.phase = 'GAME_OVER';
      this.inputController.resetTransientActions();
    }
  }

  private toTutorialArenaPoint(alongRatio: number, crossRatio: number): { x: number; y: number } {
    const raw = toWorldPoint(this.blueprint.orientation, this.bounds, alongRatio, crossRatio);
    const minY = TUTORIAL_BANNER_HEIGHT + 30;
    const maxY = Math.max(minY + 20, this.bounds.height - 64);
    const minX = 36;
    const maxX = Math.max(minX + 20, this.bounds.width - 36);
    return {
      x: Math.max(minX, Math.min(maxX, raw.x)),
      y: Math.max(minY, Math.min(maxY, raw.y)),
    };
  }

  private prepareCurrentTutorialStep(): void {
    const step = getCurrentTutorialStepSpec(this.tutorialState);
    this.pools.enemies.releaseAll();
    this.pools.projectiles.releaseAll();
    this.powerUps.length = 0;
    this.boss = this.createInactiveBoss();
    this.bossWarningTimer = 0;

    if (step.id === 'movement') {
      this.spawnTutorialTargetSquad(3, 'drone');
    } else if (step.id === 'weapons') {
      const weaponKinds: PowerUpKind[] = ['spread', 'laser', 'homing'];
      for (let index = 0; index < weaponKinds.length; index++) {
        const point = this.toTutorialArenaPoint(0.46, 0.28 + index * 0.22);
        this.spawnSpecificPowerUp(weaponKinds[index], point.x, point.y);
      }
      this.spawnTutorialTargetSquad(3, 'drone');
    } else if (step.id === 'speed-shield') {
      const speedPos = this.toTutorialArenaPoint(0.46, 0.36);
      const shieldPos = this.toTutorialArenaPoint(0.46, 0.64);
      this.spawnSpecificPowerUp('speed', speedPos.x, speedPos.y);
      this.spawnSpecificPowerUp('shield', shieldPos.x, shieldPos.y);
      this.spawnTutorialTargetSquad(1, 'drone');
    } else if (step.id === 'force-pod') {
      if (this.player.hasForcePod) {
        this.tutorialState.podEquipped = true;
        this.tutorialState.progress = 1;
      } else {
        const podPos = this.toTutorialArenaPoint(0.46, 0.5);
        this.spawnSpecificPowerUp('force-pod', podPos.x, podPos.y);
      }
      this.spawnTutorialTargetSquad(1, 'drone');
    } else if (step.id === 'bit-drones') {
      if (!this.player.hasForcePod) {
        this.player.hasForcePod = true;
        this.player.forcePodX = this.player.x;
        this.player.forcePodY = this.player.y;
      }
      const remainingBits = Math.max(0, MAX_BIT_DRONES - this.player.bitDrones.length);
      this.tutorialState.progress = MAX_BIT_DRONES - remainingBits;
      if (remainingBits === 0) {
        this.advanceTutorialStep();
        return;
      }
      for (let index = 0; index < remainingBits; index++) {
        const crossRatio = remainingBits === 1 ? 0.5 : 0.36 + index * 0.28;
        const orbPos = this.toTutorialArenaPoint(0.46, crossRatio);
        this.spawnSpecificPowerUp('force-pod', orbPos.x, orbPos.y);
      }
      this.spawnTutorialTargetSquad(2, 'drone');
    } else if (step.id === 'wave-cannon') {
      this.player.chargeProgress = Math.max(this.player.chargeProgress, 0.55);
      this.activateTutorialBoss();
    } else if (step.id === 'complete') {
      this.inputController.resetTransientActions();
    }
  }

  private spawnTutorialTargetSquad(count: number, kind: EnemyKind): void {
    for (let index = 0; index < count; index++) {
      const crossRatio = count === 1 ? 0.5 : 0.28 + (index / (count - 1)) * 0.44;
      const spawnPos = this.toTutorialArenaPoint(0.84, crossRatio);
      this.spawnEnemy(kind, spawnPos.x, spawnPos.y, index, false);
    }
  }

  private fireTutorialTrainingOrb(enemy: EnemyEntity): void {
    enemy.muzzleFlashTimer = 0.14;
    enemy.fireTimer = 1.85;
    const angleToPlayer = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
    this.spawnProjectile({
      fromPlayer: false,
      kind: 'enemy-orb',
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(angleToPlayer) * 145,
      vy: Math.sin(angleToPlayer) * 145,
      radius: 5,
      damage: 1,
      piercing: false,
      maxLife: 4.5,
      color: '#fb7185',
    });
  }

  private hasTutorialStepChanged(stepIndexBefore: number): boolean {
    return this.phase === 'TUTORIAL' && this.tutorialState.stepIndex !== stepIndexBefore;
  }

  private hasTutorialPowerUp(kind: PowerUpKind): boolean {
    for (let index = 0; index < this.powerUps.length; index++) {
      if (this.powerUps[index].kind === kind) {
        return true;
      }
    }
    return false;
  }

  private ensureTutorialStepOrbsPresent(): void {
    const step = getCurrentTutorialStepSpec(this.tutorialState);

    if (step.id === 'weapons') {
      const hasWeaponOrb =
        this.hasTutorialPowerUp('spread') ||
        this.hasTutorialPowerUp('laser') ||
        this.hasTutorialPowerUp('homing');
      if (!hasWeaponOrb) {
        const point = this.toTutorialArenaPoint(0.48, 0.5);
        this.spawnSpecificPowerUp('laser', point.x, point.y);
      }
      return;
    }

    if (step.id === 'speed-shield') {
      const needsSpeedOrb = !this.tutorialState.collectedSpeed && !this.hasTutorialPowerUp('speed');
      if (needsSpeedOrb) {
        const speedPos = this.toTutorialArenaPoint(0.46, 0.36);
        this.spawnSpecificPowerUp('speed', speedPos.x, speedPos.y);
      }

      const needsShieldOrb =
        !this.tutorialState.collectedShield && !this.hasTutorialPowerUp('shield');
      if (needsShieldOrb) {
        const shieldPos = this.toTutorialArenaPoint(0.46, 0.64);
        this.spawnSpecificPowerUp('shield', shieldPos.x, shieldPos.y);
      }
      return;
    }

    if (step.id === 'force-pod') {
      const needsPodOrb = !this.tutorialState.podEquipped && !this.hasTutorialPowerUp('force-pod');
      if (needsPodOrb) {
        const podPos = this.toTutorialArenaPoint(0.46, 0.5);
        this.spawnSpecificPowerUp('force-pod', podPos.x, podPos.y);
      }
      return;
    }

    if (step.id === 'bit-drones') {
      const needsBitOrb =
        this.player.bitDrones.length < MAX_BIT_DRONES && !this.hasTutorialPowerUp('force-pod');
      if (needsBitOrb) {
        const orbPos = this.toTutorialArenaPoint(0.46, 0.5);
        this.spawnSpecificPowerUp('force-pod', orbPos.x, orbPos.y);
      }
    }
  }

  private updateTutorialDirector(dt: number): void {
    const step = getCurrentTutorialStepSpec(this.tutorialState);
    if (step.id === 'complete') {
      return;
    }

    if (this.tutorialState.bossDefeatTimer > 0) {
      this.tutorialState.bossDefeatTimer = Math.max(0, this.tutorialState.bossDefeatTimer - dt);

      const shouldTriggerFinalBoom =
        !this.tutorialState.bossDefeatFinaleTriggered &&
        this.tutorialState.bossDefeatTimer <= 1.1;
      if (shouldTriggerFinalBoom) {
        this.tutorialState.bossDefeatFinaleTriggered = true;
        this.screenShake = Math.max(this.screenShake, 15);
        this.audio.playExplosion(true);
        this.spawnExplosion(
          this.tutorialState.bossDefeatX,
          this.tutorialState.bossDefeatY,
          '#fef08a',
          36
        );
      }

      if (this.tutorialState.bossDefeatTimer <= 0) {
        this.advanceTutorialStep();
      }
      return;
    }

    this.tutorialState.stepElapsed += dt;
    this.tutorialState.respawnCooldown = Math.max(0, this.tutorialState.respawnCooldown - dt);

    this.ensureTutorialStepOrbsPresent();

    const needsTargets =
      (step.id === 'movement' || step.id === 'weapons') &&
      this.pools.enemies.active.length === 0 &&
      this.tutorialState.respawnCooldown <= 0;
    if (needsTargets) {
      this.spawnTutorialTargetSquad(2, 'drone');
      this.tutorialState.respawnCooldown = 1.6;
    }
  }

  private recordTutorialEnemyDestroyed(): void {
    if (this.phase !== 'TUTORIAL') {
      return;
    }

    const step = getCurrentTutorialStepSpec(this.tutorialState);
    if (step.id !== 'movement') {
      return;
    }

    this.tutorialState.progress++;
    if (this.tutorialState.progress >= step.goalCount) {
      this.advanceTutorialStep();
    }
  }

  private recordTutorialPowerUpCollected(kind: PowerUpKind, addedBitDrone: boolean): void {
    if (this.phase !== 'TUTORIAL') {
      return;
    }

    const step = getCurrentTutorialStepSpec(this.tutorialState);
    if (step.id === 'weapons' && (kind === 'spread' || kind === 'laser' || kind === 'homing')) {
      this.tutorialState.progress++;
      if (this.tutorialState.progress >= step.goalCount) {
        this.advanceTutorialStep();
      }
    } else if (step.id === 'speed-shield') {
      if (kind === 'speed') {
        this.tutorialState.collectedSpeed = true;
      } else if (kind === 'shield') {
        this.tutorialState.collectedShield = true;
      }
      this.tutorialState.progress =
        (this.tutorialState.collectedSpeed ? 1 : 0) + (this.tutorialState.collectedShield ? 1 : 0);
      if (this.tutorialState.progress >= step.goalCount) {
        this.advanceTutorialStep();
      }
    } else if (step.id === 'force-pod' && kind === 'force-pod') {
      this.tutorialState.podEquipped = true;
      this.tutorialState.progress = 1 + (this.tutorialState.podToggled ? 1 : 0);
      if (this.tutorialState.progress >= step.goalCount) {
        this.advanceTutorialStep();
      }
    } else if (step.id === 'bit-drones' && addedBitDrone) {
      this.tutorialState.progress = this.player.bitDrones.length;
      if (this.tutorialState.progress >= step.goalCount) {
        this.advanceTutorialStep();
      }
    }
  }

  private recordTutorialPodToggle(): void {
    if (this.phase !== 'TUTORIAL') {
      return;
    }

    const step = getCurrentTutorialStepSpec(this.tutorialState);
    if (step.id !== 'force-pod' || !this.tutorialState.podEquipped) {
      return;
    }

    this.tutorialState.podToggled = true;
    this.tutorialState.progress = 2;
    this.advanceTutorialStep();
  }

  /** Award XP: the run's score, a "+N XP" pop where it was earned, and the pilot's level for this ship. */
  private addScore(points: number, x?: number, y?: number, size: 'normal' | 'large' = 'normal'): void {
    this.score += points;
    if (x !== undefined && y !== undefined) {
      this.floatingTexts.add(`+${points} XP`, x, y, size === 'large' ? '#fbbf24' : '#fde047', size === 'large' ? 2.2 : undefined, size);
    }
    // Practice doesn't count: only real runs bank pilot XP (as the zombie game's test drive doesn't).
    if (this.phase === 'PLAYING') {
      this.bankPilotXp(points);
    }
    if (this.score > this.highScore) {
      this.highScore = this.score;
      writeStoredHighScore(this.highScore);
    }
    if (this.runMode === 'daily' && this.score > this.dailyHighScore) {
      this.dailyHighScore = this.score;
      writeStoredDailyHighScore(this.dailyDateKey, this.dailyHighScore);
    }
  }

  private spawnProjectile(
    config: Omit<ProjectileEntity, 'active' | 'life' | 'deflected'> & { deflected?: boolean }
  ): void {
    const shot = this.pools.projectiles.acquire();
    shot.active = true;
    shot.fromPlayer = config.fromPlayer;
    shot.deflected = config.deflected ?? false;
    shot.kind = config.kind;
    shot.x = config.x;
    shot.y = config.y;
    shot.vx = config.vx;
    shot.vy = config.vy;
    shot.radius = config.radius;
    shot.damage = config.damage;
    shot.piercing = config.piercing;
    shot.life = 0;
    shot.maxLife = config.maxLife;
    shot.color = config.color;

    if (config.fromPlayer && !shot.deflected && this.phase === 'PLAYING') {
      this.difficultyScaler.recordShotFired();
    }
  }

  private spawnSpriteExplosion(
    kind: ExplosionKind,
    x: number,
    y: number,
    size: number,
    delay = 0
  ): void {
    const explosion = this.pools.explosions.acquire();
    const clipId = this.animator.getExplosionClipId(kind);
    const allowRotation = kind !== 'mega';
    explosion.kind = kind;
    explosion.x = x;
    explosion.y = y;
    explosion.size = size;
    explosion.age = 0;
    explosion.delay = delay;
    explosion.duration = this.animator.getClipDuration(clipId);
    explosion.rotation = allowRotation ? Math.floor(Math.random() * 4) * (Math.PI / 2) : 0;
  }

  private spawnExplosion(x: number, y: number, color: string, count: number): void {
    const radiusScale = count > 16 ? 1.25 : 1;
    this.particleSystem.emitDebrisBurst(
      x,
      y,
      color,
      this.blueprint.palette.wallTrim,
      count,
      radiusScale
    );
  }

  private distanceSq(ax: number, ay: number, bx: number, by: number): number {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  private bankPilotXp(points: number): void {
    const shipId = this.player.shipId;
    const gain = addPilotXp(pilotFor(this.pilotBook, shipId), points);
    this.pilotBook = { ...this.pilotBook, [shipId]: gain.pilot };
    writeStoredPilotLevels(this.pilotBook);
    if (gain.levelsGained > 0) {
      this.celebratePilotLevelUp(gain.pilot.level);
    }
  }

  /** Level up mid-run: the shout, the new level, and a boon (shield + a weapon level) right now. */
  private celebratePilotLevelUp(level: number): void {
    const player = this.player;
    player.hasShield = true;
    player.weaponLevel = Math.min(PLAYER_MAX_WEAPON_LEVEL, player.weaponLevel + 1);
    this.audio.playPowerUp();
    this.spawnSpriteExplosion('plasma-cyan', player.x, player.y, 96);
    this.floatingTexts.add('LEVEL UP!!!', player.x, player.y - 44, '#fde047', 2.4, 'large');
    this.floatingTexts.add(`PILOT LV ${level}`, player.x, player.y - 30, '#67e8f9', 2.4);
    this.floatingTexts.add('BOON: SHIELD + WEAPON UP', player.x, player.y - 18, '#4ade80', 2.4);
  }

  private buildHudSnapshot(): HudSnapshot {
    const stageProgress = Math.max(0, Math.min(1, this.scrollDistance / this.blueprint.totalLength));
    const bossHealthRatio = this.boss.active
      ? Math.max(0, this.boss.health / this.boss.maxHealth)
      : 0;

    return {
      phase: this.phase,
      runMode: this.runMode,
      dailyDateKey: this.dailyDateKey,
      dailySeed: this.dailySeed,
      dailyHighScore: this.dailyHighScore,
      shipId: this.selectedShipId,
      score: this.score,
      highScore: this.highScore,
      stageNumber: this.blueprint.stageNumber,
      stageSeed: this.blueprint.seed,
      biomeName: this.blueprint.palette.name,
      orientation: this.blueprint.orientation,
      difficultyTier: this.difficultyScaler.getProfile().tier,
      lives: Math.max(0, this.player.lives),
      maxLives: this.player.maxLives,
      hasShield: this.player.hasShield,
      weapon: this.player.weapon,
      weaponLevel: this.player.weaponLevel,
      speedLevel: this.player.speedLevel,
      hasForcePod: this.player.hasForcePod,
      forcePodAttached: this.player.forcePodAttached,
      bitDroneCount: this.player.bitDrones.length,
      chargeRatio: this.player.chargeProgress,
      stageProgress,
      bossActive: this.boss.active,
      bossWarning: this.bossWarningTimer > 0,
      bossName: this.boss.name,
      bossHealthRatio,
      bossPhase: this.boss.phase,
      bossArmored: this.hasActiveBossTurrets(),
      enemiesDefeated: this.enemiesDefeated,
      soundMuted: this.audio.isMuted(),
      selectedShipLockHint: shipLockHint(this.selectedShipId, this.pilotProgress),
      unlockedShipIds: SHIP_SEQUENCE.filter((shipId) => isShipUnlocked(shipId, this.pilotProgress)),
      unlockReveal: this.phase === 'STAGE_CLEAR' ? (this.newlyUnlockedShips[0] ?? null) : null,
      pilotLevel: pilotFor(this.pilotBook, this.selectedShipId).level,
      pilotXpFraction: xpBarFraction(pilotFor(this.pilotBook, this.selectedShipId)),
      pilotNextPerk: nextPerkLabel(pilotFor(this.pilotBook, this.selectedShipId).level),
      tutorial: this.phase === 'TUTORIAL' ? buildTutorialSnapshot(this.tutorialState) : null,
      stageClearSummary: this.lastStageClearSummary,
      controlBindings: this.controlBindings,
      settingsOpen: this.settingsOpen,
      listeningControlAction: this.listeningControlAction,
    };
  }

  setOnOpenOnline(callback: (() => void) | null): void {
    this.onOpenOnline = callback;
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  getSelectedShipId(): ShipId {
    return this.selectedShipId;
  }

  getStageNumber(): number {
    return this.blueprint.stageNumber;
  }

  isHostableRun(): boolean {
    const isStandardMode = this.runMode !== 'daily';
    const isActiveOrPaused = this.phase === 'PLAYING' || this.phase === 'PAUSED';
    return isStandardMode && isActiveOrPaused;
  }

  addWingman(id: string, shipId: ShipId, callsign: string): WingmanEntity | null {
    const existing = this.wingmen.find((item) => item.id === id);
    if (existing) return existing;
    const usedSlots = new Set(this.wingmen.map((item) => item.slot));
    let freeSlot = -1;
    for (let slot = 1; slot < MAX_COOP_PLAYERS; slot += 1) {
      if (!usedSlots.has(slot)) {
        freeSlot = slot;
        break;
      }
    }
    if (freeSlot < 0) return null;
    const wingman = createWingmanEntity(
      id,
      freeSlot,
      shipId,
      callsign,
      this.bounds,
      this.blueprint.orientation
    );
    this.wingmen.push(wingman);
    return wingman;
  }

  removeWingman(id: string): void {
    this.wingmen = this.wingmen.filter((item) => item.id !== id);
  }

  clearWingmen(): void {
    this.wingmen = [];
  }

  applyWingmanInput(id: string, input: WingmanInput): void {
    const wingman = this.wingmen.find((item) => item.id === id);
    if (!wingman) return;
    wingman.input = input;
  }

  getCoopRoster(hostCallsign: string, localId: string): CoopRosterEntry[] {
    const hostEntry: CoopRosterEntry = {
      id: 'host',
      slot: 0,
      callsign: hostCallsign || 'P1',
      shipId: this.player.shipId,
      accentColor: WINGMAN_ACCENT_COLORS[0],
      lives: Math.max(0, this.player.lives),
      maxLives: this.player.maxLives,
      isHost: true,
      isLocal: localId === 'host',
    };
    const guestEntries: CoopRosterEntry[] = this.wingmen.map((wingman) => ({
      id: wingman.id,
      slot: wingman.slot,
      callsign: wingman.callsign,
      shipId: wingman.state.shipId,
      accentColor: wingman.accentColor,
      lives: Math.max(0, wingman.state.lives),
      maxLives: wingman.state.maxLives,
      isHost: false,
      isLocal: wingman.id === localId,
    }));
    return [hostEntry, ...guestEntries];
  }

  readLocalWingmanInput(): WingmanInput {
    const state = this.inputState;
    const pointerDelta = this.inputController.consumePointerDelta();
    let moveX = (state.keyRight ? 1 : 0) - (state.keyLeft ? 1 : 0);
    let moveY = (state.keyDown ? 1 : 0) - (state.keyUp ? 1 : 0);
    if (moveX === 0 && Math.abs(pointerDelta.dx) > 0.25) {
      moveX = Math.max(-1, Math.min(1, pointerDelta.dx / 12));
    }
    if (moveY === 0 && Math.abs(pointerDelta.dy) > 0.25) {
      moveY = Math.max(-1, Math.min(1, pointerDelta.dy / 12));
    }
    const barrelRoll = state.barrelRollRequested;
    const togglePod = state.podToggleRequested;
    const waveCannon = state.wavePulseRequested;
    state.barrelRollRequested = false;
    state.podToggleRequested = false;
    state.wavePulseRequested = false;

    return {
      moveX,
      moveY,
      firing: state.fireHeld || state.pointerActive,
      barrelRoll,
      waveCannon,
      togglePod,
    };
  }

  private updateWingmen(dt: number): void {
    for (const wingman of this.wingmen) {
      stepWingman(wingman, dt, this.bounds, this.blueprint.orientation, (config) =>
        this.spawnProjectile(config)
      );
    }
  }

  private resolveWingmanCollisionsAll(): void {
    for (const wingman of this.wingmen) {
      resolveWingmanCollisions(
        wingman,
        this.pools.enemies.active,
        this.pools.projectiles.active,
        this.powerUps,
        {
          spawnProjectile: (config) => this.spawnProjectile(config),
          onDeflectProjectile: (shot) => this.deflectEnemyProjectile(shot),
          onWingmanHit: (x, y, shielded, fatal) => {
            this.screenShake = Math.max(this.screenShake, shielded ? 5 : 8);
            this.spawnExplosion(x, y, shielded ? '#22d3ee' : '#ef4444', shielded ? 10 : 16);
            this.spawnSpriteExplosion(
              shielded ? 'plasma-cyan' : fatal ? 'mega' : 'fireball',
              x,
              y,
              fatal ? 96 : 68
            );
            this.audio.playPlayerHit();
            const hostDead = this.player.lives <= 0;
            const allWingmenDead = this.wingmen.every((item) => item.state.lives <= 0);
            if (hostDead && allWingmenDead) {
              this.phase = 'GAME_OVER';
            }
          },
          onWingmanPickup: (pickedBy, kind) => {
            this.audio.playPowerUp();
            this.addScore(150, pickedBy.state.x, pickedBy.state.y - 16);
            this.floatingTexts.add(
              `${pickedBy.callsign} +${kind.toUpperCase()}`,
              pickedBy.state.x,
              pickedBy.state.y - 30,
              pickedBy.accentColor
            );
          },
        }
      );
    }
  }
}
