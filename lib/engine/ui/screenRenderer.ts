import { formatLocaleNumber } from '@/lib/utils';
import {
  ORIENTATION_LABELS,
  ORIENTATION_SEQUENCE,
  SHIP_SEQUENCE,
  SHIP_SPECS,
} from '../constants';
import type { SpriteAtlas } from '../spriteAtlas';
import { TUTORIAL_ITEM_GUIDE } from '../tutorialDirector';
import type { Bounds, HudSnapshot, ShipId, StageOrientation } from '../types';
import {
  drawArcadeOptionButton,
  drawArcadeStartButton,
  drawCanvasButton,
  drawPanel,
  drawPixelSparkle,
  drawSpeakerGlyph,
  isRectHovered,
} from './atoms';
import type { CanvasButtonHitbox, CanvasPointerState, CanvasRect } from './types';

export function renderCanvasModalScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  selectedOrientation: StageOrientation,
  selectedShipId: ShipId,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const isTutorialComplete = hud.phase === 'TUTORIAL' && hud.tutorial?.stepId === 'complete';
  if (hud.phase === 'PLAYING' || (hud.phase === 'TUTORIAL' && !isTutorialComplete)) {
    return;
  }

  ctx.save();

  if (hud.phase === 'TITLE_MENU') {
    renderTitleScreen(
      ctx,
      bounds,
      hud,
      selectedOrientation,
      selectedShipId,
      pointer,
      hitboxes,
      atlas,
      elapsedTime
    );
  } else {
    ctx.fillStyle = 'rgba(7, 9, 15, 0.72)';
    ctx.fillRect(0, 0, bounds.width, bounds.height);

    if (hud.phase === 'PAUSED') {
      renderPauseScreen(ctx, bounds, hud, pointer, hitboxes);
    } else if (hud.phase === 'STAGE_CLEAR') {
      renderStageClearScreen(ctx, bounds, hud, pointer, hitboxes);
    } else if (hud.phase === 'GAME_OVER') {
      renderGameOverScreen(ctx, bounds, hud, pointer, hitboxes);
    } else if (isTutorialComplete) {
      renderTutorialCompleteScreen(ctx, bounds, pointer, hitboxes, atlas, elapsedTime);
    }
  }

  ctx.restore();
}

function drawTitleVignette(ctx: CanvasRenderingContext2D, bounds: Bounds): void {
  const centerX = bounds.width / 2;
  const centerY = bounds.height * 0.46;
  const outerRadius = Math.max(bounds.width, bounds.height) * 0.75;
  const radial = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, outerRadius);
  radial.addColorStop(0, 'rgba(6, 10, 22, 0.56)');
  radial.addColorStop(0.65, 'rgba(5, 8, 18, 0.42)');
  radial.addColorStop(1, 'rgba(4, 6, 14, 0.72)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, bounds.width, bounds.height);
}

function drawClassicArcadeHeader(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[]
): void {
  const isCompactWidth = bounds.width < 360;
  const labelFont = isCompactWidth
    ? '700 8px "Press Start 2P", monospace'
    : '700 9px "Press Start 2P", monospace';
  const valueFont = isCompactWidth
    ? '700 10px "Press Start 2P", monospace'
    : '700 11px "Press Start 2P", monospace';

  ctx.save();
  ctx.textBaseline = 'top';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#38bdf8';
  ctx.font = labelFont;
  ctx.fillText('1UP', 16, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.font = valueFont;
  ctx.fillText(formatLocaleNumber(hud.score), 16, 28);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f43f5e';
  ctx.font = labelFont;
  ctx.fillText('HI-SCORE', bounds.width / 2, 14);
  ctx.fillStyle = '#fbbf24';
  ctx.font = valueFont;
  ctx.fillText(formatLocaleNumber(hud.highScore), bounds.width / 2, 28);

  const muteRect: CanvasRect = { x: bounds.width - 42, y: 12, width: 30, height: 30 };
  const muteHovered = isRectHovered(muteRect, pointer);
  ctx.fillStyle = muteHovered ? 'rgba(51, 65, 85, 0.85)' : 'rgba(10, 16, 32, 0.72)';
  ctx.strokeStyle = muteHovered ? '#38bdf8' : '#334155';
  ctx.lineWidth = 1.5;
  ctx.fillRect(muteRect.x, muteRect.y, muteRect.width, muteRect.height);
  ctx.strokeRect(muteRect.x + 0.5, muteRect.y + 0.5, muteRect.width - 1, muteRect.height - 1);
  drawSpeakerGlyph(ctx, muteRect.x + 15, muteRect.y + 15, hud.soundMuted, '#e2e8f0');
  hitboxes.push({ id: 'title-mute', rect: muteRect, action: { type: 'toggle-mute' } });

  ctx.restore();
}

function drawTitleLogoHero(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  logoWidth: number,
  logoHeight: number,
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const bobOffset = Math.sin(elapsedTime * 2.4) * 3.5;
  const drawX = centerX - logoWidth / 2;
  const drawY = topY + bobOffset;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = 'rgba(56, 189, 248, 0.32)';
  ctx.shadowBlur = 22;

  if (atlas.titleLogo.loaded) {
    ctx.drawImage(atlas.titleLogo.image, drawX, drawY, logoWidth, logoHeight);
  } else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 44px "Press Start 2P", monospace';
    ctx.fillText('2141', centerX, drawY + logoHeight / 2);
  }

  ctx.shadowBlur = 0;

  const sparklePhaseA = Math.max(0, Math.sin(elapsedTime * 3.6));
  const sparklePhaseB = Math.max(0, Math.sin(elapsedTime * 3.6 + 2.1));
  const sparklePhaseC = Math.max(0, Math.sin(elapsedTime * 3.6 + 4.2));

  drawPixelSparkle(
    ctx,
    drawX + logoWidth * 0.21,
    drawY + logoHeight * 0.18,
    5 + sparklePhaseA * 4,
    sparklePhaseA * 0.9,
    '#7dd3fc'
  );
  drawPixelSparkle(
    ctx,
    drawX + logoWidth * 0.79,
    drawY + logoHeight * 0.14,
    5 + sparklePhaseB * 5,
    sparklePhaseB * 0.95,
    '#fef08a'
  );
  drawPixelSparkle(
    ctx,
    drawX + logoWidth * 0.19,
    drawY + logoHeight * 0.85,
    4 + sparklePhaseC * 4,
    sparklePhaseC * 0.85,
    '#fbbf24'
  );

  const ruleY = topY + logoHeight + 14;
  const ruleHalfWidth = Math.min(logoWidth * 0.48, 160);
  const ruleGradient = ctx.createLinearGradient(
    centerX - ruleHalfWidth,
    ruleY,
    centerX + ruleHalfWidth,
    ruleY
  );
  ruleGradient.addColorStop(0, 'rgba(56, 189, 248, 0)');
  ruleGradient.addColorStop(0.25, '#38bdf8');
  ruleGradient.addColorStop(0.5, '#fef08a');
  ruleGradient.addColorStop(0.75, '#f59e0b');
  ruleGradient.addColorStop(1, 'rgba(245, 158, 11, 0)');

  ctx.fillStyle = ruleGradient;
  ctx.fillRect(centerX - ruleHalfWidth, ruleY, ruleHalfWidth * 2, 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 9px "Press Start 2P", monospace';
  ctx.fillText('HYPER ORBITAL STRIKER', centerX, ruleY + 8);
  ctx.restore();
}

function drawTitleShipHangar(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  contentWidth: number,
  hangarHeight: number,
  selectedOrientation: StageOrientation,
  selectedShipId: ShipId,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const shipSpec = SHIP_SPECS[selectedShipId];
  const isVertical = selectedOrientation !== 'horizontal';
  const isDescent = selectedOrientation === 'top-to-bottom';
  const shipCenterY = topY + hangarHeight * 0.42;

  const arrowWidth = 34;
  const arrowHeight = 36;
  const arrowSpan = Math.min(contentWidth, 290);
  const prevRect: CanvasRect = {
    x: centerX - arrowSpan / 2,
    y: shipCenterY - arrowHeight / 2,
    width: arrowWidth,
    height: arrowHeight,
  };
  const nextRect: CanvasRect = {
    x: centerX + arrowSpan / 2 - arrowWidth,
    y: shipCenterY - arrowHeight / 2,
    width: arrowWidth,
    height: arrowHeight,
  };

  drawArcadeOptionButton(ctx, prevRect, '◀', false, isRectHovered(prevRect, pointer));
  drawArcadeOptionButton(ctx, nextRect, '▶', false, isRectHovered(nextRect, pointer));
  hitboxes.push(
    { id: 'ship-prev', rect: prevRect, action: { type: 'cycle-ship', direction: -1 } },
    { id: 'ship-next', rect: nextRect, action: { type: 'cycle-ship', direction: 1 } }
  );

  const driftX = Math.sin(elapsedTime * 2.1) * (isVertical ? 8 : 4);
  const driftY = Math.cos(elapsedTime * 2.6) * 4;
  const shipX = centerX + driftX;
  const shipY = shipCenterY + driftY;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const halo = ctx.createRadialGradient(shipX, shipY, 4, shipX, shipY, 46);
  halo.addColorStop(0, `${shipSpec.accentColor}44`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(shipX, shipY, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(shipX, shipY);
  if (isVertical) {
    ctx.rotate(isDescent ? Math.PI : 0);
  }

  const strip = isVertical ? atlas.shipsTopDown[selectedShipId] : atlas.ships[selectedShipId];
  const isHeavyChassis = selectedShipId === 'titan';
  const drawWidth = isVertical ? (isHeavyChassis ? 58 : 56) : isHeavyChassis ? 66 : 64;
  const drawHeight = isVertical ? (isHeavyChassis ? 58 : 56) : isHeavyChassis ? 48 : 46;
  const isFiringBurst = Math.floor(elapsedTime * 2.4) % 4 === 0;
  const frameIndex = isFiringBurst ? 3 : 0;

  ctx.drawImage(
    strip.image,
    frameIndex * strip.frameWidth,
    0,
    strip.frameWidth,
    strip.frameHeight,
    -drawWidth / 2,
    -drawHeight / 2,
    drawWidth,
    drawHeight
  );

  ctx.restore();

  const labelY = topY + hangarHeight - 30;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = shipSpec.accentColor;
  ctx.font = '700 9.5px "Press Start 2P", monospace';
  ctx.fillText(shipSpec.name, centerX, labelY);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillText(shipSpec.tagline, centerX, labelY + 14);

  const pipSpacing = 12;
  const pipStartX = centerX - ((SHIP_SEQUENCE.length - 1) * pipSpacing) / 2;
  const pipY = labelY + 29;
  for (let index = 0; index < SHIP_SEQUENCE.length; index++) {
    const isCurrent = SHIP_SEQUENCE[index] === selectedShipId;
    ctx.fillStyle = isCurrent ? shipSpec.accentColor : '#334155';
    ctx.fillRect(pipStartX + index * pipSpacing - (isCurrent ? 4 : 2.5), pipY, isCurrent ? 8 : 5, 3);
  }

  ctx.restore();
}

function renderTitleScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  selectedOrientation: StageOrientation,
  selectedShipId: ShipId,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  drawTitleVignette(ctx, bounds);
  drawClassicArcadeHeader(ctx, bounds, hud, pointer, hitboxes);

  const centerX = bounds.width / 2;
  const contentWidth = Math.min(bounds.width - 28, 356);
  const contentLeft = centerX - contentWidth / 2;
  const availableHeight = bounds.height - 92;
  const isCompactHeight = availableHeight < 420;

  const logoWidth = Math.min(contentWidth, isCompactHeight ? 216 : 324);
  const logoHeight = Math.round(logoWidth * (151 / 480));
  const subtitleHeight = 26;
  const hangarHeight = isCompactHeight ? 84 : 104;
  const selectorBlockHeight = 52;
  const startButtonHeight = isCompactHeight ? 38 : 42;
  const tutorialButtonHeight = isCompactHeight ? 28 : 32;
  const actionButtonGap = 7;
  const sectionGap = isCompactHeight ? 8 : 14;

  const totalStackHeight =
    logoHeight +
    subtitleHeight +
    hangarHeight +
    selectorBlockHeight +
    startButtonHeight +
    actionButtonGap +
    tutorialButtonHeight +
    sectionGap * 3;
  const stackStartY = Math.max(46, 46 + (availableHeight - totalStackHeight) / 2);

  drawTitleLogoHero(ctx, centerX, stackStartY, logoWidth, logoHeight, atlas, elapsedTime);

  const hangarTopY = stackStartY + logoHeight + subtitleHeight + sectionGap;
  drawTitleShipHangar(
    ctx,
    centerX,
    hangarTopY,
    contentWidth,
    hangarHeight,
    selectedOrientation,
    selectedShipId,
    pointer,
    hitboxes,
    atlas,
    elapsedTime
  );

  const selectorLabelY = hangarTopY + hangarHeight + sectionGap;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 8.5px "Press Start 2P", monospace';
  ctx.fillText('- SELECT STAGE VECTOR -', centerX, selectorLabelY);
  ctx.restore();

  const optionGap = 6;
  const optionWidth = (contentWidth - optionGap * 2) / 3;
  const optionY = selectorLabelY + 15;
  const optionHeight = 34;
  const useCompactLabels = optionWidth < 104;

  for (let index = 0; index < ORIENTATION_SEQUENCE.length; index++) {
    const orientation = ORIENTATION_SEQUENCE[index];
    const rect: CanvasRect = {
      x: contentLeft + index * (optionWidth + optionGap),
      y: optionY,
      width: optionWidth,
      height: optionHeight,
    };
    const isSelected = orientation === selectedOrientation;
    const rawLabel =
      useCompactLabels && orientation === 'horizontal'
        ? 'SIDE'
        : ORIENTATION_LABELS[orientation];

    drawArcadeOptionButton(ctx, rect, rawLabel, isSelected, isRectHovered(rect, pointer));
    hitboxes.push({
      id: `orientation-${orientation}`,
      rect,
      action: { type: 'select-orientation', orientation },
    });
  }

  const startWidth = Math.min(contentWidth, 300);
  const startRect: CanvasRect = {
    x: centerX - startWidth / 2,
    y: optionY + optionHeight + sectionGap,
    width: startWidth,
    height: startButtonHeight,
  };
  const showChevrons = Math.floor(elapsedTime * 3.2) % 2 === 0;
  const startLabel = showChevrons ? '▶ PRESS START ◀' : '  PRESS START  ';
  drawArcadeStartButton(ctx, startRect, startLabel, isRectHovered(startRect, pointer), elapsedTime);
  hitboxes.push({
    id: 'title-start',
    rect: startRect,
    action: { type: 'start-game' },
  });

  const tutorialRect: CanvasRect = {
    x: centerX - startWidth / 2,
    y: startRect.y + startButtonHeight + actionButtonGap,
    width: startWidth,
    height: tutorialButtonHeight,
  };
  drawArcadeOptionButton(
    ctx,
    tutorialRect,
    'FLIGHT TUTORIAL · ITEMS',
    false,
    isRectHovered(tutorialRect, pointer)
  );
  hitboxes.push({
    id: 'title-tutorial',
    rect: tutorialRect,
    action: { type: 'start-tutorial' },
  });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  const isWideViewport = bounds.width >= 540;
  const controlsLine = isWideViewport
    ? 'DRAG OR WASD TO STEER · SPACE FIRE · SHIFT WAVE · C POD'
    : 'DRAG ANYWHERE TO STEER · AUTO-FIRE · TAP WAVE';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillText(controlsLine, centerX, bounds.height - 30);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 8.5px "Press Start 2P", monospace';
  ctx.fillText(`CREDIT ${formatLocaleNumber(1)}  ·  2141 ARCADE SYSTEM`, centerX, bounds.height - 12);
  ctx.restore();
}

function renderPauseScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[]
): void {
  const panelWidth = Math.min(bounds.width - 32, 286);
  const panelHeight = 232;
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(46, (bounds.height - panelHeight) / 2 + 8),
    width: panelWidth,
    height: panelHeight,
  };

  drawPanel(ctx, panelRect, '#334155');

  const pad = 20;
  const left = panelRect.x + pad;
  const innerWidth = panelWidth - pad * 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 11px "DM Sans", sans-serif';
  ctx.fillText(
    `Stage ${formatLocaleNumber(hud.stageNumber)} · ${hud.biomeName}`,
    left,
    panelRect.y + 18
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "Chakra Petch", sans-serif';
  ctx.fillText('Paused', left, panelRect.y + 36);

  const resumeRect: CanvasRect = { x: left, y: panelRect.y + 82, width: innerWidth, height: 36 };
  const restartRect: CanvasRect = { x: left, y: panelRect.y + 128, width: innerWidth, height: 36 };
  const menuRect: CanvasRect = { x: left, y: panelRect.y + 174, width: innerWidth, height: 36 };

  drawCanvasButton(ctx, resumeRect, 'Resume', 'primary', isRectHovered(resumeRect, pointer));
  drawCanvasButton(ctx, restartRect, 'Restart Run', 'secondary', isRectHovered(restartRect, pointer));
  drawCanvasButton(ctx, menuRect, 'Main Menu', 'ghost', isRectHovered(menuRect, pointer));

  hitboxes.push(
    { id: 'pause-resume', rect: resumeRect, action: { type: 'resume' } },
    { id: 'pause-restart', rect: restartRect, action: { type: 'restart' } },
    { id: 'pause-menu', rect: menuRect, action: { type: 'main-menu' } }
  );
}

function renderStageClearScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[]
): void {
  const panelWidth = Math.min(bounds.width - 32, 310);
  const panelHeight = 238;
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(46, (bounds.height - panelHeight) / 2 + 8),
    width: panelWidth,
    height: panelHeight,
  };

  drawPanel(ctx, panelRect, 'rgba(16, 185, 129, 0.55)');

  const pad = 20;
  const left = panelRect.x + pad;
  const innerWidth = panelWidth - pad * 2;
  const midX = left + innerWidth / 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#34d399';
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.fillText(
    `Stage ${formatLocaleNumber(hud.stageNumber)} · ${hud.biomeName}`,
    left,
    panelRect.y + 18
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 26px "Chakra Petch", sans-serif';
  ctx.fillText('Sector Cleared', left, panelRect.y + 36);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
  ctx.fillRect(left, panelRect.y + 74, innerWidth, 1);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10.5px "DM Sans", sans-serif';
  ctx.fillText('Score', left, panelRect.y + 84);
  ctx.fillText('Hostiles Destroyed', midX, panelRect.y + 84);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(formatLocaleNumber(hud.score), left, panelRect.y + 100);

  ctx.fillStyle = '#f8fafc';
  ctx.fillText(formatLocaleNumber(hud.enemiesDefeated), midX, panelRect.y + 100);

  const currentIdx = ORIENTATION_SEQUENCE.indexOf(hud.orientation);
  const nextOrientation = ORIENTATION_SEQUENCE[(currentIdx + 1) % ORIENTATION_SEQUENCE.length];
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10.5px "DM Sans", sans-serif';
  ctx.fillText('Next Stage Vector', left, panelRect.y + 128);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 12.5px "DM Sans", sans-serif';
  ctx.fillText(
    `Stage ${formatLocaleNumber(hud.stageNumber + 1)} · ${ORIENTATION_LABELS[nextOrientation]}`,
    left,
    panelRect.y + 144
  );

  ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
  ctx.fillRect(left, panelRect.y + 168, innerWidth, 1);

  const nextRect: CanvasRect = {
    x: left,
    y: panelRect.y + panelHeight - 54,
    width: innerWidth,
    height: 38,
  };
  drawCanvasButton(ctx, nextRect, 'Next Stage', 'primary', isRectHovered(nextRect, pointer));
  hitboxes.push({ id: 'clear-next', rect: nextRect, action: { type: 'next-stage' } });
}

function renderGameOverScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[]
): void {
  const panelWidth = Math.min(bounds.width - 32, 310);
  const panelHeight = 278;
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(44, (bounds.height - panelHeight) / 2 + 8),
    width: panelWidth,
    height: panelHeight,
  };

  drawPanel(ctx, panelRect, 'rgba(244, 63, 94, 0.55)');

  const pad = 20;
  const left = panelRect.x + pad;
  const innerWidth = panelWidth - pad * 2;
  const midX = left + innerWidth / 2;
  const isNewRecord = hud.score > 0 && hud.score >= hud.highScore;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fb7185';
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.fillText(
    isNewRecord ? 'New High Score' : `Reached Stage ${formatLocaleNumber(hud.stageNumber)}`,
    left,
    panelRect.y + 18
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 26px "Chakra Petch", sans-serif';
  ctx.fillText('Game Over', left, panelRect.y + 36);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
  ctx.fillRect(left, panelRect.y + 74, innerWidth, 1);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10.5px "DM Sans", sans-serif';
  ctx.fillText('Final Score', left, panelRect.y + 84);
  ctx.fillText('Best Score', midX, panelRect.y + 84);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(formatLocaleNumber(hud.score), left, panelRect.y + 100);

  ctx.fillStyle = '#f8fafc';
  ctx.fillText(formatLocaleNumber(hud.highScore), midX, panelRect.y + 100);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10.5px "DM Sans", sans-serif';
  ctx.fillText('Stage', left, panelRect.y + 128);
  ctx.fillText('Destroyed', midX, panelRect.y + 128);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(formatLocaleNumber(hud.stageNumber), left, panelRect.y + 144);
  ctx.fillText(formatLocaleNumber(hud.enemiesDefeated), midX, panelRect.y + 144);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
  ctx.fillRect(left, panelRect.y + 168, innerWidth, 1);

  const retryRect: CanvasRect = { x: left, y: panelRect.y + 180, width: innerWidth, height: 38 };
  const menuRect: CanvasRect = { x: left, y: panelRect.y + 226, width: innerWidth, height: 34 };

  drawCanvasButton(ctx, retryRect, 'Play Again', 'primary', isRectHovered(retryRect, pointer));
  drawCanvasButton(ctx, menuRect, 'Main Menu', 'ghost', isRectHovered(menuRect, pointer));

  hitboxes.push(
    { id: 'gameover-retry', rect: retryRect, action: { type: 'restart' } },
    { id: 'gameover-menu', rect: menuRect, action: { type: 'main-menu' } }
  );
}

function renderTutorialCompleteScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const panelWidth = Math.min(bounds.width - 28, 396);
  const panelHeight = Math.min(bounds.height - 86, 314);
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(70, (bounds.height - panelHeight) / 2 + 18),
    width: panelWidth,
    height: panelHeight,
  };

  drawPanel(ctx, panelRect, 'rgba(56, 189, 248, 0.72)');

  const pad = 16;
  const left = panelRect.x + pad;
  const innerWidth = panelWidth - pad * 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 8.5px "Press Start 2P", monospace';
  ctx.fillText('SIMULATION COMPLETE', left, panelRect.y + 14);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 18px "Chakra Petch", sans-serif';
  ctx.fillText('Upgrade & Item Field Guide', left, panelRect.y + 28);

  const gridTop = panelRect.y + 56;
  const colWidth = innerWidth / 2;
  const rowHeight = 48;
  const frameIndex = Math.floor(elapsedTime * 8) % 4;
  ctx.imageSmoothingEnabled = false;

  for (let index = 0; index < TUTORIAL_ITEM_GUIDE.length; index++) {
    const item = TUTORIAL_ITEM_GUIDE[index];
    const col = index % 2;
    const row = Math.floor(index / 2);
    const cellX = left + col * colWidth;
    const cellY = gridTop + row * rowHeight;
    const strip = atlas.powerUps[item.kind];

    ctx.drawImage(
      strip.image,
      (frameIndex % strip.frameCount) * strip.frameWidth,
      0,
      strip.frameWidth,
      strip.frameHeight,
      cellX,
      cellY + 4,
      26,
      26
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillText(`${item.code} · ${item.name}`, cellX + 32, cellY + 3, colWidth - 36);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 9.5px "DM Sans", sans-serif';
    ctx.fillText(item.detail, cellX + 32, cellY + 18, colWidth - 36);
  }

  const buttonRowY = panelRect.y + panelHeight - 48;
  const launchWidth = Math.round(innerWidth * 0.62);
  const menuWidth = innerWidth - launchWidth - 8;
  const launchRect: CanvasRect = { x: left, y: buttonRowY, width: launchWidth, height: 36 };
  const menuRect: CanvasRect = {
    x: left + launchWidth + 8,
    y: buttonRowY,
    width: menuWidth,
    height: 36,
  };

  drawArcadeStartButton(ctx, launchRect, '▶ LAUNCH ◀', isRectHovered(launchRect, pointer), elapsedTime);
  drawCanvasButton(ctx, menuRect, 'Menu', 'secondary', isRectHovered(menuRect, pointer));

  hitboxes.push(
    { id: 'tutorial-launch', rect: launchRect, action: { type: 'start-game' } },
    { id: 'tutorial-menu', rect: menuRect, action: { type: 'main-menu' } }
  );
}
