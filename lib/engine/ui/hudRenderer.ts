import { formatLocaleNumber, formatLocalePercent } from '@/lib/utils';
import { ORIENTATION_LABELS, POWERUP_SHORT_CODES, WEAPON_LABELS } from '../constants';
import { formatKeyCodeLabel } from '../controlBindings';
import type { SpriteAtlas } from '../spriteAtlas';
import type { Bounds, HudSnapshot, TutorialSnapshot } from '../types';
import {
  drawArcadeOptionButton,
  drawCanvasButton,
  drawHeartGlyph,
  drawMeterBar,
  drawPauseGlyph,
  drawShieldGlyph,
  drawSpeakerGlyph,
  isRectHovered,
} from './atoms';
import type { CanvasButtonHitbox, CanvasPointerState, CanvasRect } from './types';

export const CANVAS_HUD_HEIGHT = 34;
export const TUTORIAL_BANNER_HEIGHT = 64;

export function renderCanvasHud(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  if (hud.phase === 'TITLE_MENU') {
    return;
  }

  if (hud.phase === 'TUTORIAL' && hud.tutorial) {
    renderTutorialHud(ctx, bounds, hud, hud.tutorial, pointer, hitboxes, atlas, elapsedTime);
    return;
  }

  const { width, height } = bounds;
  const isPlaying = hud.phase === 'PLAYING';
  const isWideViewport = width >= 540;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 25, 0.9)';
  ctx.fillRect(0, 0, width, CANVAS_HUD_HEIGHT);
  ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
  ctx.fillRect(0, CANVAS_HUD_HEIGHT - 1, width, 1);

  const midY = CANVAS_HUD_HEIGHT / 2;
  let cursorX = 12;

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 15px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('2141', cursorX, midY + 0.5);
  cursorX += 46;

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10px "DM Sans", sans-serif';
  ctx.fillText('XP', cursorX, midY);
  cursorX += 18;

  const formattedScore = formatLocaleNumber(hud.score);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText(formattedScore, cursorX, midY + 0.5);
  cursorX += Math.max(46, ctx.measureText(formattedScore).width + 12);

  // Pilot level for this ship, with progress to the next level underneath.
  const levelLabel = `LV ${formatLocaleNumber(hud.pilotLevel)}`;
  ctx.fillStyle = '#67e8f9';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText(levelLabel, cursorX, midY - 2);
  const levelWidth = Math.max(34, ctx.measureText(levelLabel).width);
  drawMeterBar(ctx, cursorX, midY + 6, levelWidth, 3, hud.pilotXpFraction, '#67e8f9');
  cursorX += levelWidth + 14;

  if (isWideViewport) {
    const isDailyRun = hud.runMode === 'daily';
    ctx.fillStyle = isDailyRun ? '#38bdf8' : '#94a3b8';
    ctx.font = '500 10px "DM Sans", sans-serif';
    ctx.fillText(isDailyRun ? 'Daily Best' : 'Best', cursorX, midY);
    cursorX += isDailyRun ? 50 : 26;

    const displayedBest = isDailyRun ? hud.dailyHighScore : hud.highScore;
    const formattedBest = formatLocaleNumber(displayedBest);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(formattedBest, cursorX, midY + 0.5);
    cursorX += Math.max(44, ctx.measureText(formattedBest).width + 16);

    const formattedStage = formatLocaleNumber(hud.stageNumber);
    const formattedWeaponLevel = formatLocaleNumber(hud.weaponLevel);
    const dailyTag = isDailyRun ? `DAILY #${hud.dailySeed} · ` : '';
    const stageMeta = `${dailyTag}Stage ${formattedStage} · ${ORIENTATION_LABELS[hud.orientation]} · ${WEAPON_LABELS[hud.weapon]} Lv.${formattedWeaponLevel}`;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px "DM Sans", sans-serif';
    ctx.fillText(stageMeta, cursorX, midY);
  }

  let rightEdge = width - 8;

  if (isPlaying) {
    const pauseRect: CanvasRect = { x: rightEdge - 28, y: 3, width: 28, height: 28 };
    const pauseHovered = isRectHovered(pauseRect, pointer);
    if (pauseHovered) {
      ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
      ctx.beginPath();
      ctx.roundRect(pauseRect.x, pauseRect.y, pauseRect.width, pauseRect.height, 4);
      ctx.fill();
    }
    drawPauseGlyph(ctx, pauseRect.x + 14, pauseRect.y + 14, '#e2e8f0');
    hitboxes.push({ id: 'hud-pause', rect: pauseRect, action: { type: 'pause' } });
    rightEdge -= 32;
  }

  const muteRect: CanvasRect = { x: rightEdge - 28, y: 3, width: 28, height: 28 };
  const muteHovered = isRectHovered(muteRect, pointer);
  if (muteHovered) {
    ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
    ctx.beginPath();
    ctx.roundRect(muteRect.x, muteRect.y, muteRect.width, muteRect.height, 4);
    ctx.fill();
  }
  drawSpeakerGlyph(ctx, muteRect.x + 14, muteRect.y + 14, hud.soundMuted, '#e2e8f0');
  hitboxes.push({ id: 'hud-mute', rect: muteRect, action: { type: 'toggle-mute' } });
  rightEdge -= 36;

  if (hud.hasShield) {
    drawShieldGlyph(ctx, rightEdge - 6, midY, 12, '#22d3ee');
    rightEdge -= 20;
  }

  if (hud.bitDroneCount > 0) {
    for (let index = 0; index < hud.bitDroneCount; index++) {
      const pipX = rightEdge - 6 - index * 12;
      ctx.fillStyle = index === 0 ? '#22d3ee' : '#fb7185';
      ctx.beginPath();
      ctx.moveTo(pipX, midY - 4.5);
      ctx.lineTo(pipX + 4.5, midY);
      ctx.lineTo(pipX, midY + 4.5);
      ctx.lineTo(pipX - 4.5, midY);
      ctx.closePath();
      ctx.fill();
    }
    rightEdge -= hud.bitDroneCount * 12 + 6;
  }

  const formattedLives = formatLocaleNumber(hud.lives);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(formattedLives, rightEdge, midY + 0.5);
  const livesTextWidth = ctx.measureText(formattedLives).width;
  drawHeartGlyph(ctx, rightEdge - livesTextWidth - 9, midY, 11, '#f43f5e');
  rightEdge -= livesTextWidth + 24;

  if (isWideViewport && isPlaying) {
    const meterWidth = 82;
    const meterX = rightEdge - meterWidth;
    const meterRect: CanvasRect = { x: meterX - 4, y: 3, width: meterWidth + 8, height: 28 };
    const waveReady = hud.chargeRatio >= 0.45;
    const meterHovered = waveReady && isRectHovered(meterRect, pointer);
    if (meterHovered) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.roundRect(meterRect.x, meterRect.y, meterRect.width, meterRect.height, 4);
      ctx.fill();
    }
    const wavePercent = formatLocalePercent(hud.chargeRatio);
    ctx.fillStyle = waveReady ? '#f8fafc' : '#cbd5e1';
    ctx.font = '600 9px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Wave', meterX, 10);
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = hud.chargeRatio >= 0.98 ? '#fbbf24' : waveReady ? '#38bdf8' : '#94a3b8';
    ctx.fillText(wavePercent, meterX + meterWidth, 10);
    drawMeterBar(
      ctx,
      meterX,
      19,
      meterWidth,
      5,
      hud.chargeRatio,
      hud.chargeRatio >= 0.98 ? '#fbbf24' : '#38bdf8'
    );
    hitboxes.push({
      id: 'hud-wave-meter',
      rect: meterRect,
      action: { type: 'fire-wave' },
      disabled: !waveReady,
    });
  }

  if (isPlaying && hud.bossActive) {
    renderBossHealthOverlay(ctx, width, hud);
  }

  if (isPlaying && !hud.bossActive) {
    const modePrefix = hud.runMode === 'daily' ? `DAILY #${hud.dailySeed} · ` : '';
    const progressLabel = `${modePrefix}${ORIENTATION_LABELS[hud.orientation]} · ${formatLocalePercent(hud.stageProgress)}`;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(progressLabel, 12, height - 10);
  }

  if (isPlaying) {
    renderTouchActionControls(ctx, width, height, hud, pointer, hitboxes, elapsedTime);
  }

  ctx.restore();
}

function renderBossHealthOverlay(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  hud: HudSnapshot,
  topY = CANVAS_HUD_HEIGHT + 8
): void {
  const barWidth = Math.min(viewportWidth - 32, 300);
  const barX = (viewportWidth - barWidth) / 2;
  const barY = topY;
  const isTutorialBoss = hud.phase === 'TUTORIAL';
  const phaseLabel = hud.bossPhase === 3 ? 'PH III' : hud.bossPhase === 2 ? 'PH II' : 'PH I';
  const statusTag = isTutorialBoss
    ? hud.bossHealthRatio <= 0.26
      ? ' · FINISH WITH WAVE'
      : ' · WAVE WEAKPOINT'
    : hud.bossArmored
      ? ' · ARMORED'
      : '';
  const barColor =
    hud.bossPhase === 3 ? '#e879f9' : hud.bossPhase === 2 ? '#f97316' : '#f43f5e';

  ctx.fillStyle = 'rgba(10, 14, 25, 0.88)';
  ctx.strokeStyle = isTutorialBoss
    ? 'rgba(250, 204, 21, 0.7)'
    : hud.bossArmored
      ? 'rgba(56, 189, 248, 0.65)'
      : 'rgba(244, 63, 94, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barWidth, 30, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 10px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${hud.bossName} · ${phaseLabel}${statusTag}`, barX + 10, barY + 6);

  ctx.fillStyle = '#fda4af';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(formatLocalePercent(hud.bossHealthRatio), barX + barWidth - 10, barY + 6);

  drawMeterBar(ctx, barX + 10, barY + 20, barWidth - 20, 5, hud.bossHealthRatio, barColor);
}

function renderTouchActionControls(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  elapsedTime: number
): void {
  const waveReady = hud.chargeRatio >= 0.45;
  const fullCharge = hud.chargeRatio >= 0.98;
  const isWideViewport = viewportWidth >= 540;
  const waveWidth = isWideViewport ? 148 : 138;
  const waveHeight = 54;
  const waveRect: CanvasRect = {
    x: viewportWidth - waveWidth - 14,
    y: viewportHeight - waveHeight - 14,
    width: waveWidth,
    height: waveHeight,
  };
  const hovered = isRectHovered(waveRect, pointer);
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 7);

  ctx.save();
  if (waveReady) {
    ctx.shadowColor = fullCharge ? 'rgba(251, 191, 36, 0.5)' : 'rgba(56, 189, 248, 0.45)';
    ctx.shadowBlur = hovered ? 16 : 8 + pulse * 6;
  }

  ctx.fillStyle = fullCharge
    ? hovered
      ? '#fde047'
      : '#facc15'
    : waveReady
      ? hovered
        ? '#38bdf8'
        : '#0284c7'
      : 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = fullCharge
    ? '#fef9c3'
    : waveReady
      ? '#bae6fd'
      : 'rgba(71, 85, 105, 0.85)';
  ctx.lineWidth = waveReady ? 2 : 1.2;
  ctx.beginPath();
  ctx.roundRect(waveRect.x, waveRect.y, waveRect.width, waveRect.height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  const primaryText = fullCharge ? 'WAVE READY!' : waveReady ? 'LAUNCH WAVE' : 'CHARGING WAVE';
  const chargePercentText = formatLocalePercent(hud.chargeRatio);
  const waveKeyLabel = formatKeyCodeLabel(hud.controlBindings.wave);
  const subText = isWideViewport
    ? `${chargePercentText} · ${waveKeyLabel} / RMB`
    : `${chargePercentText} · TAP`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fullCharge ? '#090d16' : waveReady ? '#f8fafc' : '#94a3b8';
  ctx.font = '700 12px "Chakra Petch", sans-serif';
  ctx.fillText(primaryText, waveRect.x + waveRect.width / 2, waveRect.y + 16);

  ctx.fillStyle = fullCharge
    ? 'rgba(9, 13, 22, 0.82)'
    : waveReady
      ? 'rgba(224, 242, 254, 0.92)'
      : '#64748b';
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  ctx.fillText(subText, waveRect.x + waveRect.width / 2, waveRect.y + 32);

  const barPadding = 12;
  const barX = waveRect.x + barPadding;
  const barY = waveRect.y + waveRect.height - 11;
  const barWidth = waveRect.width - barPadding * 2;
  ctx.fillStyle = fullCharge ? 'rgba(9, 13, 22, 0.28)' : 'rgba(15, 23, 42, 0.65)';
  ctx.fillRect(barX, barY, barWidth, 5);
  ctx.fillStyle = fullCharge ? '#090d16' : waveReady ? '#e0f2fe' : '#38bdf8';
  ctx.fillRect(barX, barY, barWidth * Math.max(0, Math.min(1, hud.chargeRatio)), 5);
  ctx.restore();

  hitboxes.push({
    id: 'touch-wave',
    rect: waveRect,
    action: { type: 'fire-wave' },
    disabled: !waveReady,
  });

  if (hud.hasForcePod) {
    const podWidth = 96;
    const podHeight = 54;
    const podRect: CanvasRect = {
      x: waveRect.x - podWidth - 10,
      y: viewportHeight - podHeight - 14,
      width: podWidth,
      height: podHeight,
    };
    const podLabel = hud.forcePodAttached ? 'Orbit Pod' : 'Dock Pod';
    drawCanvasButton(
      ctx,
      podRect,
      podLabel,
      'accent-orange',
      isRectHovered(podRect, pointer),
      false
    );
    hitboxes.push({
      id: 'touch-pod',
      rect: podRect,
      action: { type: 'toggle-pod' },
    });
  }
}

function renderTutorialHud(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  tutorial: TutorialSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const { width, height } = bounds;
  const isComplete = tutorial.stepId === 'complete';
  const isCompactWidth = width < 460;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 13, 26, 0.94)';
  ctx.fillRect(0, 0, width, TUTORIAL_BANNER_HEIGHT);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, TUTORIAL_BANNER_HEIGHT - 2, width, 2);

  let leftX = 12;
  if (tutorial.featuredItems.length > 0 && !isComplete) {
    ctx.imageSmoothingEnabled = false;
    const itemSize = isCompactWidth ? 22 : 26;
    const itemGap = 4;
    const frameIndex = Math.floor(elapsedTime * 8) % 4;
    for (let index = 0; index < tutorial.featuredItems.length; index++) {
      const kind = tutorial.featuredItems[index];
      const strip = atlas.powerUps[kind];
      const drawY = (TUTORIAL_BANNER_HEIGHT - itemSize) / 2 - 4;
      ctx.drawImage(
        strip.image,
        (frameIndex % strip.frameCount) * strip.frameWidth,
        0,
        strip.frameWidth,
        strip.frameHeight,
        leftX,
        drawY,
        itemSize,
        itemSize
      );

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(POWERUP_SHORT_CODES[kind], leftX + itemSize / 2, drawY + itemSize + 1);
      leftX += itemSize + itemGap;
    }
    leftX += 6;
  }

  let rightEdge = width - 10;
  const exitRect: CanvasRect = { x: rightEdge - 52, y: 14, width: 52, height: 34 };
  drawArcadeOptionButton(ctx, exitRect, 'EXIT', false, isRectHovered(exitRect, pointer));
  hitboxes.push({ id: 'tutorial-exit', rect: exitRect, action: { type: 'main-menu' } });
  rightEdge -= 58;

  if (!isComplete) {
    const nextRect: CanvasRect = { x: rightEdge - 58, y: 14, width: 58, height: 34 };
    drawArcadeOptionButton(ctx, nextRect, 'NEXT', true, isRectHovered(nextRect, pointer));
    hitboxes.push({ id: 'tutorial-next', rect: nextRect, action: { type: 'tutorial-next-step' } });
    rightEdge -= 64;
  }

  const maxTextWidth = Math.max(100, rightEdge - leftX - 8);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const stepLabel = `SIM ${formatLocaleNumber(tutorial.stepNumber)}/${formatLocaleNumber(tutorial.totalSteps)} · ${tutorial.title}`;
  ctx.fillStyle = '#fbbf24';
  ctx.font = isCompactWidth
    ? '700 8px "Press Start 2P", monospace'
    : '700 9.5px "Press Start 2P", monospace';
  ctx.fillText(stepLabel, leftX, 11, maxTextWidth);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = isCompactWidth
    ? '600 9px "JetBrains Mono", monospace'
    : '600 10.5px "JetBrains Mono", monospace';
  ctx.fillText(tutorial.instruction, leftX, 28, maxTextWidth);

  const progressText = `${tutorial.objectiveLabel}: ${formatLocaleNumber(tutorial.progress)} / ${formatLocaleNumber(tutorial.goalCount)}`;
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  ctx.fillText(progressText, leftX, 45, maxTextWidth);

  if (!isComplete && hud.bossActive) {
    renderBossHealthOverlay(ctx, width, hud, TUTORIAL_BANNER_HEIGHT + 8);
  }

  if (!isComplete) {
    renderTouchActionControls(ctx, width, height, hud, pointer, hitboxes, elapsedTime);
  }

  ctx.restore();
}
