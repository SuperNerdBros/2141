import { formatLocaleNumber, formatLocalePercent } from '@/lib/utils';
import { ORIENTATION_LABELS, POWERUP_SHORT_CODES, WEAPON_LABELS } from '../constants';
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
  ctx.fillText('Score', cursorX, midY);
  cursorX += 32;

  const formattedScore = formatLocaleNumber(hud.score);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText(formattedScore, cursorX, midY + 0.5);
  cursorX += Math.max(46, ctx.measureText(formattedScore).width + 14);

  if (isWideViewport) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 10px "DM Sans", sans-serif';
    ctx.fillText('Best', cursorX, midY);
    cursorX += 26;

    const formattedBest = formatLocaleNumber(hud.highScore);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(formattedBest, cursorX, midY + 0.5);
    cursorX += Math.max(44, ctx.measureText(formattedBest).width + 16);

    const formattedStage = formatLocaleNumber(hud.stageNumber);
    const formattedWeaponLevel = formatLocaleNumber(hud.weaponLevel);
    const stageMeta = `Stage ${formattedStage} · ${ORIENTATION_LABELS[hud.orientation]} · ${WEAPON_LABELS[hud.weapon]} Lv.${formattedWeaponLevel}`;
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
    const meterWidth = 74;
    const meterX = rightEdge - meterWidth;
    const wavePercent = formatLocalePercent(hud.chargeRatio);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 9px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Wave', meterX, 10);
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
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
  }

  if (isPlaying && hud.bossActive) {
    renderBossHealthOverlay(ctx, width, hud);
  }

  if (isPlaying && !hud.bossActive) {
    const progressLabel = `${ORIENTATION_LABELS[hud.orientation]} · ${formatLocalePercent(hud.stageProgress)}`;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(progressLabel, 12, height - 10);
  }

  if (isPlaying) {
    renderTouchActionControls(ctx, width, height, hud, pointer, hitboxes);
  }

  ctx.restore();
}

function renderBossHealthOverlay(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  hud: HudSnapshot
): void {
  const barWidth = Math.min(viewportWidth - 32, 300);
  const barX = (viewportWidth - barWidth) / 2;
  const barY = CANVAS_HUD_HEIGHT + 8;
  const phaseLabel = hud.bossPhase === 3 ? 'PH III' : hud.bossPhase === 2 ? 'PH II' : 'PH I';
  const armorTag = hud.bossArmored ? ' · ARMORED' : '';
  const barColor =
    hud.bossPhase === 3 ? '#e879f9' : hud.bossPhase === 2 ? '#f97316' : '#f43f5e';

  ctx.fillStyle = 'rgba(10, 14, 25, 0.88)';
  ctx.strokeStyle = hud.bossArmored ? 'rgba(56, 189, 248, 0.65)' : 'rgba(244, 63, 94, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barWidth, 30, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 10px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${hud.bossName} · ${phaseLabel}${armorTag}`, barX + 10, barY + 6);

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
  hitboxes: CanvasButtonHitbox[]
): void {
  const waveReady = hud.chargeRatio >= 0.45;
  const fullCharge = hud.chargeRatio >= 0.98;
  const waveWidth = 108;
  const waveHeight = 44;
  const waveRect: CanvasRect = {
    x: viewportWidth - waveWidth - 12,
    y: viewportHeight - waveHeight - 12,
    width: waveWidth,
    height: waveHeight,
  };

  const waveLabel = `Wave ${formatLocalePercent(hud.chargeRatio)}`;
  const waveTone = fullCharge ? 'primary' : waveReady ? 'accent-sky' : 'secondary';
  drawCanvasButton(
    ctx,
    waveRect,
    waveLabel,
    waveTone,
    isRectHovered(waveRect, pointer),
    !waveReady
  );
  hitboxes.push({
    id: 'touch-wave',
    rect: waveRect,
    action: { type: 'fire-wave' },
    disabled: !waveReady,
  });

  if (hud.hasForcePod) {
    const podWidth = 92;
    const podHeight = 44;
    const podRect: CanvasRect = {
      x: waveRect.x - podWidth - 8,
      y: viewportHeight - podHeight - 12,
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

  if (!isComplete) {
    renderTouchActionControls(ctx, width, height, hud, pointer, hitboxes);
  }

  ctx.restore();
}
