import { formatLocaleNumber, formatLocalePercent } from '@/lib/utils';
import {
  ORIENTATION_LABELS,
  ORIENTATION_SEQUENCE,
  SHIP_SEQUENCE,
  SHIP_SPECS,
} from '../constants';
import {
  CONTROL_ACTION_SPECS,
  formatKeyCodeLabel,
} from '../controlBindings';
import {
  BASELINE_HIT_RATE,
  BASELINE_TIME_TO_KILL,
  type DifficultyTier,
} from '../difficultyScaler';
import {
  getOrientationVectors,
  isReverseHorizontalOrientation,
  isSideScrollOrientation,
} from '../orientation';
import { SHIP_UNLOCK_RULES } from '../shipUnlocks';
import type { SpriteAtlas } from '../spriteAtlas';
import { TUTORIAL_ITEM_GUIDE } from '../tutorialDirector';
import type {
  Bounds,
  HudSnapshot,
  ShipId,
  StageClearSummary,
  StageOrientation,
} from '../types';
import {
  drawArcadeOptionButton,
  drawArcadeStartButton,
  drawCanvasButton,
  drawGearGlyph,
  drawPanel,
  drawPixelSparkle,
  drawSpeakerGlyph,
  drawWifiGlyph,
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

  if (hud.settingsOpen) {
    ctx.fillStyle = 'rgba(7, 9, 15, 0.8)';
    ctx.fillRect(0, 0, bounds.width, bounds.height);
    renderSettingsScreen(ctx, bounds, hud, pointer, hitboxes, elapsedTime);
  } else if (hud.phase === 'TITLE_MENU') {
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
    } else if (hud.phase === 'STAGE_CLEAR' && hud.unlockReveal) {
      renderShipUnlockScreen(ctx, bounds, hud.unlockReveal, pointer, hitboxes, atlas, elapsedTime);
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

/**
 * Full-screen reveal for a newly unlocked ship: rotating rays in the ship's colour,
 * the ship big and firing, its name and stats, what earned it, and a Continue button.
 */
function renderShipUnlockScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  shipId: ShipId,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const spec = SHIP_SPECS[shipId];
  const { width, height } = bounds;
  const centerX = width / 2;
  const isCompact = height < 420;
  const shipY = height * (isCompact ? 0.4 : 0.42);

  ctx.save();
  ctx.fillStyle = '#04060c';
  ctx.fillRect(0, 0, width, height);

  // Sunburst rays behind the ship.
  const rayCount = 16;
  const rayLength = Math.max(width, height);
  ctx.save();
  ctx.translate(centerX, shipY);
  ctx.rotate(elapsedTime * 0.35);
  ctx.fillStyle = `${spec.accentColor}22`;
  for (let index = 0; index < rayCount; index++) {
    const angle = (index / rayCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rayLength, angle, angle + Math.PI / rayCount);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const glow = ctx.createRadialGradient(centerX, shipY, 6, centerX, shipY, 150);
  glow.addColorStop(0, `${spec.accentColor}66`);
  glow.addColorStop(1, 'rgba(4, 6, 12, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Headline.
  const pulse = 0.75 + Math.sin(elapsedTime * 6) * 0.25;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${isCompact ? 14 : 20}px "Press Start 2P", monospace`;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#04060c';
  const headlineY = shipY - (isCompact ? 92 : 128);
  ctx.strokeText('NEW SHIP UNLOCKED!', centerX, headlineY, width - 24);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fde047';
  ctx.fillText('NEW SHIP UNLOCKED!', centerX, headlineY, width - 24);
  ctx.globalAlpha = 1;

  // The ship, big, bobbing and firing.
  const strip = atlas.ships[shipId];
  const scale = isCompact ? 2.4 : 3.4;
  const drawWidth = (spec.isHeavyChassis ? 66 : 64) * scale;
  const drawHeight = (spec.isHeavyChassis ? 48 : 46) * scale;
  const bob = Math.sin(elapsedTime * 2.4) * 5;
  const frameIndex = Math.floor(elapsedTime * 2.4) % 4 === 0 ? 3 : 0;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    strip.image,
    frameIndex * strip.frameWidth,
    0,
    strip.frameWidth,
    strip.frameHeight,
    centerX - drawWidth / 2,
    shipY - drawHeight / 2 + bob,
    drawWidth,
    drawHeight
  );
  const sparkleA = 0.5 + Math.sin(elapsedTime * 5) * 0.5;
  const sparkleB = 0.5 + Math.sin(elapsedTime * 5 + 2.1) * 0.5;
  drawPixelSparkle(ctx, centerX - drawWidth * 0.45, shipY - drawHeight * 0.4, 6, sparkleA, '#fde047');
  drawPixelSparkle(ctx, centerX + drawWidth * 0.42, shipY + drawHeight * 0.3, 5, sparkleB, '#ffffff');

  // Name, tagline, and what earned it.
  const nameY = shipY + drawHeight / 2 + (isCompact ? 18 : 28);
  ctx.font = `700 ${isCompact ? 12 : 16}px "Press Start 2P", monospace`;
  ctx.lineWidth = 5;
  ctx.strokeText(spec.name, centerX, nameY, width - 24);
  ctx.fillStyle = spec.accentColor;
  ctx.fillText(spec.name, centerX, nameY, width - 24);

  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(spec.tagline, centerX, nameY + 22, width - 24);

  const earned = SHIP_UNLOCK_RULES[shipId]?.earned;
  if (earned) {
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`★ ${earned} ★  NOW IN YOUR HANGAR`, centerX, nameY + 40, width - 24);
  }

  const buttonWidth = Math.min(width - 48, 300);
  const buttonHeight = 40;
  const buttonRect: CanvasRect = {
    x: centerX - buttonWidth / 2,
    y: Math.min(height - buttonHeight - 16, nameY + 60),
    width: buttonWidth,
    height: buttonHeight,
  };
  const chevrons = Math.floor(elapsedTime * 3.2) % 2 === 0;
  drawArcadeStartButton(
    ctx,
    buttonRect,
    chevrons ? '▶ CONTINUE ◀' : '  CONTINUE  ',
    isRectHovered(buttonRect, pointer),
    elapsedTime
  );
  hitboxes.push({ id: 'unlock-continue', rect: buttonRect, action: { type: 'dismiss-unlock' } });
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

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f43f5e';
  ctx.font = labelFont;
  ctx.fillText('BEST XP', bounds.width / 2, 14);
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

  const settingsRect: CanvasRect = { x: muteRect.x - 36, y: 12, width: 30, height: 30 };
  const settingsHovered = isRectHovered(settingsRect, pointer);
  ctx.fillStyle = settingsHovered ? 'rgba(51, 65, 85, 0.85)' : 'rgba(10, 16, 32, 0.72)';
  ctx.strokeStyle = settingsHovered ? '#fbbf24' : '#334155';
  ctx.lineWidth = 1.5;
  ctx.fillRect(settingsRect.x, settingsRect.y, settingsRect.width, settingsRect.height);
  ctx.strokeRect(
    settingsRect.x + 0.5,
    settingsRect.y + 0.5,
    settingsRect.width - 1,
    settingsRect.height - 1
  );
  drawGearGlyph(
    ctx,
    settingsRect.x + 15,
    settingsRect.y + 15,
    settingsHovered ? '#fbbf24' : '#e2e8f0'
  );
  hitboxes.push({ id: 'title-settings', rect: settingsRect, action: { type: 'open-settings' } });

  const onlineRect: CanvasRect = { x: settingsRect.x - 36, y: 12, width: 30, height: 30 };
  const onlineHovered = isRectHovered(onlineRect, pointer);
  ctx.fillStyle = onlineHovered ? 'rgba(51, 65, 85, 0.85)' : 'rgba(10, 16, 32, 0.72)';
  ctx.strokeStyle = onlineHovered ? '#38bdf8' : '#334155';
  ctx.lineWidth = 1.5;
  ctx.fillRect(onlineRect.x, onlineRect.y, onlineRect.width, onlineRect.height);
  ctx.strokeRect(
    onlineRect.x + 0.5,
    onlineRect.y + 0.5,
    onlineRect.width - 1,
    onlineRect.height - 1
  );
  drawWifiGlyph(
    ctx,
    onlineRect.x + 15,
    onlineRect.y + 15,
    onlineHovered ? '#38bdf8' : '#e2e8f0'
  );
  hitboxes.push({ id: 'title-online', rect: onlineRect, action: { type: 'open-online' } });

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
  ctx.fillText('SUPER KHRO-FIGHTER', centerX, ruleY + 8);
  ctx.restore();
}

function drawTitleShipHangar(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  bayWidth: number,
  bayHeight: number,
  isCompact: boolean,
  selectedOrientation: StageOrientation,
  selectedShipId: ShipId,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  atlas: SpriteAtlas,
  elapsedTime: number
): void {
  const shipSpec = SHIP_SPECS[selectedShipId];
  const lockHint = hud.selectedShipLockHint;
  const isLocked = lockHint !== null;
  const accent = isLocked ? '#64748b' : shipSpec.accentColor;
  const isTopDown = !isSideScrollOrientation(selectedOrientation);
  const isReverseHorizontal = isReverseHorizontalOrientation(selectedOrientation);
  const vectors = getOrientationVectors(selectedOrientation);
  const bayLeft = centerX - bayWidth / 2;

  ctx.save();

  // The bay: a quiet frame tinted with the ship's colour.
  ctx.fillStyle = 'rgba(8, 12, 24, 0.62)';
  ctx.fillRect(bayLeft, topY, bayWidth, bayHeight);
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 1;
  ctx.strokeRect(bayLeft + 0.5, topY + 0.5, bayWidth - 1, bayHeight - 1);

  const shipCenterY = topY + bayHeight * 0.37;

  // Arrows sit inside the bay, level with the ship.
  const arrowWidth = 30;
  const arrowHeight = 40;
  const prevRect: CanvasRect = {
    x: bayLeft + 8,
    y: shipCenterY - arrowHeight / 2,
    width: arrowWidth,
    height: arrowHeight,
  };
  const nextRect: CanvasRect = {
    x: bayLeft + bayWidth - 8 - arrowWidth,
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

  const shipScale = isCompact ? 1.55 : 1.9;
  const shipX = centerX + Math.sin(elapsedTime * 2.1) * (isTopDown ? 6 : 3);
  const shipY = shipCenterY + Math.cos(elapsedTime * 2.6) * 3;

  const halo = ctx.createRadialGradient(shipX, shipY, 4, shipX, shipY, 60 * shipScale);
  halo.addColorStop(0, isLocked ? 'rgba(100, 116, 139, 0.16)' : `${shipSpec.accentColor}40`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(bayLeft, topY, bayWidth, bayHeight);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(shipX, shipY);
  if (isTopDown) {
    ctx.rotate(vectors.shipAngle + Math.PI / 2);
  } else if (isReverseHorizontal) {
    ctx.scale(-1, 1);
  }
  const strip = isTopDown ? atlas.shipsTopDown[selectedShipId] : atlas.ships[selectedShipId];
  const isHeavyChassis = shipSpec.isHeavyChassis;
  const drawWidth = (isTopDown ? (isHeavyChassis ? 58 : 56) : isHeavyChassis ? 66 : 64) * shipScale;
  const drawHeight = (isTopDown ? (isHeavyChassis ? 58 : 56) : isHeavyChassis ? 48 : 46) * shipScale;
  const isFiringBurst = !isLocked && Math.floor(elapsedTime * 2.4) % 4 === 0;
  // A locked ship shows only as a faint silhouette.
  if (isLocked) {
    ctx.globalAlpha = 0.16;
  }
  ctx.drawImage(
    isLocked ? strip.flash : strip.image,
    (isFiringBurst ? 3 : 0) * strip.frameWidth,
    0,
    strip.frameWidth,
    strip.frameHeight,
    -drawWidth / 2,
    -drawHeight / 2,
    drawWidth,
    drawHeight
  );
  ctx.restore();

  // Name and tagline (or what unlocks it).
  const nameY = topY + bayHeight * 0.68;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `700 ${isCompact ? 10 : 12}px "Press Start 2P", monospace`;
  ctx.fillText(isLocked ? `🔒 ${shipSpec.name}` : shipSpec.name, centerX, nameY, bayWidth - 20);

  ctx.fillStyle = isLocked ? '#fbbf24' : '#cbd5e1';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText(lockHint ?? shipSpec.tagline, centerX, nameY + (isCompact ? 14 : 17), bayWidth - 20);

  // Footer strip of the bay: pilot level and XP on the left, hangar pips on the right.
  const footerY = topY + bayHeight - 12;
  const pipSpacing = 10;
  const pipsWidth = (SHIP_SEQUENCE.length - 1) * pipSpacing;
  const pipStartX = bayLeft + bayWidth - 14 - pipsWidth;
  for (let index = 0; index < SHIP_SEQUENCE.length; index++) {
    const isCurrent = SHIP_SEQUENCE[index] === selectedShipId;
    const isPipLocked = !hud.unlockedShipIds.includes(SHIP_SEQUENCE[index]);
    ctx.fillStyle = isCurrent ? accent : isPipLocked ? '#1e293b' : '#475569';
    const pipWidth = isCurrent ? 7 : 4;
    ctx.fillRect(pipStartX + index * pipSpacing - pipWidth / 2, footerY - 1.5, pipWidth, 3);
  }

  if (!isLocked) {
    const levelX = bayLeft + 14;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 7.5px "Press Start 2P", monospace';
    const levelLabel = `PILOT LV ${formatLocaleNumber(hud.pilotLevel)}`;
    ctx.fillText(levelLabel, levelX, footerY);
    const barX = levelX + ctx.measureText(levelLabel).width + 8;
    const barWidth = Math.max(24, Math.min(80, pipStartX - barX - 16));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(barX, footerY - 1.5, barWidth, 3);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(barX, footerY - 1.5, Math.round(barWidth * hud.pilotXpFraction), 3);
  }

  ctx.restore();
}

/** One-row stage vector picker: ◀ VECTOR · EAST → ▶ */
function drawVectorPicker(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  width: number,
  height: number,
  selectedOrientation: StageOrientation,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[]
): void {
  const index = ORIENTATION_SEQUENCE.indexOf(selectedOrientation);
  const count = ORIENTATION_SEQUENCE.length;
  const previous = ORIENTATION_SEQUENCE[(index - 1 + count) % count];
  const next = ORIENTATION_SEQUENCE[(index + 1) % count];
  const left = centerX - width / 2;
  const arrowWidth = 30;

  const prevRect: CanvasRect = { x: left, y: topY, width: arrowWidth, height };
  const nextRect: CanvasRect = { x: left + width - arrowWidth, y: topY, width: arrowWidth, height };
  drawArcadeOptionButton(ctx, prevRect, '◀', false, isRectHovered(prevRect, pointer));
  drawArcadeOptionButton(ctx, nextRect, '▶', false, isRectHovered(nextRect, pointer));
  hitboxes.push(
    { id: 'vector-prev', rect: prevRect, action: { type: 'select-orientation', orientation: previous } },
    { id: 'vector-next', rect: nextRect, action: { type: 'select-orientation', orientation: next } }
  );

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const midY = topY + height / 2 + 1;
  ctx.font = '700 7.5px "Press Start 2P", monospace';
  const label = 'VECTOR';
  ctx.font = '700 10px "Press Start 2P", monospace';
  const value = ORIENTATION_LABELS[selectedOrientation].toUpperCase();
  const valueWidth = ctx.measureText(value).width;
  ctx.font = '700 7.5px "Press Start 2P", monospace';
  const labelWidth = ctx.measureText(label).width;
  const gap = 10;
  const groupLeft = centerX - (labelWidth + gap + valueWidth) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.fillText(label, groupLeft, midY);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 10px "Press Start 2P", monospace';
  ctx.fillText(value, groupLeft + labelWidth + gap, midY);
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
  const contentWidth = Math.min(bounds.width - 28, 340);
  const availableHeight = bounds.height - 70;
  const isCompact = availableHeight < 440;

  const logoWidth = Math.min(contentWidth, isCompact ? 196 : 300);
  const logoHeight = Math.round(logoWidth * (151 / 480));
  const subtitleHeight = 26;
  const bayHeight = isCompact ? 124 : 164;
  const vectorHeight = isCompact ? 26 : 30;
  const startButtonHeight = isCompact ? 36 : 42;
  const secondaryButtonHeight = isCompact ? 26 : 30;
  const gap = isCompact ? 8 : 14;
  const smallGap = 7;

  const totalStackHeight =
    logoHeight +
    subtitleHeight +
    gap +
    bayHeight +
    gap +
    vectorHeight +
    gap +
    startButtonHeight +
    smallGap +
    secondaryButtonHeight;
  const stackStartY = Math.max(48, 48 + (availableHeight - totalStackHeight) / 2);

  drawTitleLogoHero(ctx, centerX, stackStartY, logoWidth, logoHeight, atlas, elapsedTime);

  const bayTopY = stackStartY + logoHeight + subtitleHeight + gap;
  drawTitleShipHangar(
    ctx,
    centerX,
    bayTopY,
    contentWidth,
    bayHeight,
    isCompact,
    selectedOrientation,
    selectedShipId,
    hud,
    pointer,
    hitboxes,
    atlas,
    elapsedTime
  );

  const vectorY = bayTopY + bayHeight + gap;
  drawVectorPicker(ctx, centerX, vectorY, contentWidth, vectorHeight, selectedOrientation, pointer, hitboxes);

  const startRect: CanvasRect = {
    x: centerX - contentWidth / 2,
    y: vectorY + vectorHeight + gap,
    width: contentWidth,
    height: startButtonHeight,
  };
  const showChevrons = Math.floor(elapsedTime * 3.2) % 2 === 0;
  const startLabel = hud.selectedShipLockHint
    ? 'SHIP LOCKED'
    : showChevrons
      ? '▶ PRESS START ◀'
      : '  PRESS START  ';
  drawArcadeStartButton(ctx, startRect, startLabel, isRectHovered(startRect, pointer), elapsedTime);
  hitboxes.push({ id: 'title-start', rect: startRect, action: { type: 'start-game' } });

  const secondaryGap = 8;
  const halfWidth = (contentWidth - secondaryGap) / 2;
  const secondaryY = startRect.y + startButtonHeight + smallGap;
  const dailyRect: CanvasRect = {
    x: startRect.x,
    y: secondaryY,
    width: halfWidth,
    height: secondaryButtonHeight,
  };
  const tutorialRect: CanvasRect = {
    x: startRect.x + halfWidth + secondaryGap,
    y: secondaryY,
    width: halfWidth,
    height: secondaryButtonHeight,
  };
  drawArcadeOptionButton(ctx, dailyRect, `DAILY #${hud.dailySeed}`, false, isRectHovered(dailyRect, pointer));
  drawArcadeOptionButton(ctx, tutorialRect, 'TUTORIAL', false, isRectHovered(tutorialRect, pointer));
  hitboxes.push(
    { id: 'title-daily', rect: dailyRect, action: { type: 'start-daily' } },
    { id: 'title-tutorial', rect: tutorialRect, action: { type: 'start-tutorial' } }
  );

  // One quiet hint line at the bottom.
  const isWideViewport = bounds.width >= 540;
  const fireKey = formatKeyCodeLabel(hud.controlBindings.fire);
  const waveKey = formatKeyCodeLabel(hud.controlBindings.wave);
  const rollKey = formatKeyCodeLabel(hud.controlBindings.barrelRoll);
  const podKey = formatKeyCodeLabel(hud.controlBindings.forcePod);
  const controlsLine = isWideViewport
    ? `MOVE · ${fireKey} FIRE · ${waveKey} WAVE · ${rollKey} ROLL · ${podKey} POD`
    : 'DRAG TO FLY · DBL-TAP ROLL · TAP WAVE';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#475569';
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillText(controlsLine, centerX, bounds.height - 12);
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
  const panelHeight = 324;
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(42, (bounds.height - panelHeight) / 2 + 8),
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
  const onlineRect: CanvasRect = { x: left, y: panelRect.y + 128, width: innerWidth, height: 36 };
  const controlsRect: CanvasRect = { x: left, y: panelRect.y + 174, width: innerWidth, height: 36 };
  const restartRect: CanvasRect = { x: left, y: panelRect.y + 220, width: innerWidth, height: 36 };
  const menuRect: CanvasRect = { x: left, y: panelRect.y + 266, width: innerWidth, height: 36 };

  drawCanvasButton(ctx, resumeRect, 'Resume', 'primary', isRectHovered(resumeRect, pointer));
  drawCanvasButton(
    ctx,
    onlineRect,
    'Online Co-op',
    'accent-sky',
    isRectHovered(onlineRect, pointer)
  );
  drawCanvasButton(
    ctx,
    controlsRect,
    'Controls & Keys',
    'secondary',
    isRectHovered(controlsRect, pointer)
  );
  drawCanvasButton(ctx, restartRect, 'Restart Run', 'secondary', isRectHovered(restartRect, pointer));
  drawCanvasButton(ctx, menuRect, 'Main Menu', 'ghost', isRectHovered(menuRect, pointer));

  hitboxes.push(
    { id: 'pause-resume', rect: resumeRect, action: { type: 'resume' } },
    { id: 'pause-online', rect: onlineRect, action: { type: 'open-online' } },
    { id: 'pause-settings', rect: controlsRect, action: { type: 'open-settings' } },
    { id: 'pause-restart', rect: restartRect, action: { type: 'restart' } },
    { id: 'pause-menu', rect: menuRect, action: { type: 'main-menu' } }
  );
}

function drawBindingRow(
  ctx: CanvasRenderingContext2D,
  rect: CanvasRect,
  label: string,
  keyLabel: string,
  isListening: boolean,
  hovered: boolean,
  elapsedTime: number
): void {
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 8);
  ctx.save();
  ctx.fillStyle = isListening
    ? `rgba(250, 204, 21, ${0.14 + pulse * 0.12})`
    : hovered
      ? 'rgba(56, 189, 248, 0.14)'
      : 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = isListening
    ? '#facc15'
    : hovered
      ? '#38bdf8'
      : 'rgba(51, 65, 85, 0.85)';
  ctx.lineWidth = isListening ? 1.8 : 1;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 6);
  ctx.fill();
  ctx.stroke();

  const midY = rect.y + rect.height / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isListening ? '#fef08a' : '#e2e8f0';
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.fillText(label, rect.x + 10, midY, rect.width - 96);

  const badgeWidth = isListening ? 82 : 68;
  const badgeHeight = rect.height - 8;
  const badgeX = rect.x + rect.width - badgeWidth - 5;
  const badgeY = rect.y + 4;
  ctx.fillStyle = isListening ? '#facc15' : hovered ? '#0284c7' : '#1e293b';
  ctx.strokeStyle = isListening ? '#fef9c3' : hovered ? '#7dd3fc' : '#475569';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, 4);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = isListening ? '#090d16' : '#f8fafc';
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  ctx.fillText(
    isListening ? 'PRESS KEY' : keyLabel,
    badgeX + badgeWidth / 2,
    midY + 0.5,
    badgeWidth - 6
  );
  ctx.restore();
}

function renderSettingsScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  elapsedTime: number
): void {
  const isWideLayout = bounds.width >= 520;
  const panelWidth = isWideLayout
    ? Math.min(bounds.width - 32, 540)
    : Math.min(bounds.width - 24, 344);
  const panelHeight = isWideLayout
    ? Math.min(bounds.height - 40, 344)
    : Math.min(bounds.height - 44, 460);
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(20, (bounds.height - panelHeight) / 2 + 6),
    width: panelWidth,
    height: panelHeight,
  };

  drawPanel(ctx, panelRect, 'rgba(56, 189, 248, 0.65)');

  const pad = 16;
  const left = panelRect.x + pad;
  const innerWidth = panelWidth - pad * 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillText('SETTINGS · KEYBOARD & MOUSE', left, panelRect.y + 14);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 20px "Chakra Petch", sans-serif';
  ctx.fillText('Flight Controls', left, panelRect.y + 27);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 9.5px "JetBrains Mono", monospace';
  const mouseNote = isWideLayout
    ? 'MOUSE: DRAG AUTO-FIRE · RMB WAVE · DBL-CLICK ROLL'
    : 'MOUSE: DRAG AUTO-FIRE · RMB WAVE';
  ctx.fillText(mouseNote, left, panelRect.y + 52, innerWidth);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.fillRect(left, panelRect.y + 67, innerWidth, 1);

  const gridTopY = panelRect.y + 75;
  if (isWideLayout) {
    const colGap = 12;
    const colWidth = (innerWidth - colGap) / 2;
    const rowHeight = 32;
    const rowGap = 6;
    const leftCount = 5;

    for (let index = 0; index < CONTROL_ACTION_SPECS.length; index++) {
      const spec = CONTROL_ACTION_SPECS[index];
      const isLeftCol = index < leftCount;
      const colIndex = isLeftCol ? 0 : 1;
      const rowIndex = isLeftCol ? index : index - leftCount;
      const rowRect: CanvasRect = {
        x: left + colIndex * (colWidth + colGap),
        y: gridTopY + rowIndex * (rowHeight + rowGap),
        width: colWidth,
        height: rowHeight,
      };
      const isListening = hud.listeningControlAction === spec.id;
      const keyLabel = formatKeyCodeLabel(hud.controlBindings[spec.id]);
      drawBindingRow(
        ctx,
        rowRect,
        spec.label,
        keyLabel,
        isListening,
        isRectHovered(rowRect, pointer),
        elapsedTime
      );
      hitboxes.push({
        id: `rebind-${spec.id}`,
        rect: rowRect,
        action: { type: 'start-rebind', controlAction: spec.id },
      });
    }

    const tipY = gridTopY + 4 * (rowHeight + rowGap) + 6;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#64748b';
    ctx.font = '500 9.5px "DM Sans", sans-serif';
    ctx.fillText(
      hud.listeningControlAction
        ? 'Press any key to assign...'
        : 'Click any binding to assign a custom key.',
      left + colWidth + colGap + 4,
      tipY,
      colWidth - 8
    );
  } else {
    const rowHeight = 30;
    const rowGap = 5;
    for (let index = 0; index < CONTROL_ACTION_SPECS.length; index++) {
      const spec = CONTROL_ACTION_SPECS[index];
      const rowRect: CanvasRect = {
        x: left,
        y: gridTopY + index * (rowHeight + rowGap),
        width: innerWidth,
        height: rowHeight,
      };
      const isListening = hud.listeningControlAction === spec.id;
      const keyLabel = formatKeyCodeLabel(hud.controlBindings[spec.id]);
      drawBindingRow(
        ctx,
        rowRect,
        spec.label,
        keyLabel,
        isListening,
        isRectHovered(rowRect, pointer),
        elapsedTime
      );
      hitboxes.push({
        id: `rebind-${spec.id}`,
        rect: rowRect,
        action: { type: 'start-rebind', controlAction: spec.id },
      });
    }
  }

  const footerY = panelRect.y + panelHeight - 48;
  ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.fillRect(left, footerY - 8, innerWidth, 1);

  const btnGap = 8;
  const presetWidth = Math.floor((innerWidth - btnGap * 2) * 0.31);
  const doneWidth = innerWidth - presetWidth * 2 - btnGap * 2;
  const wasdRect: CanvasRect = { x: left, y: footerY, width: presetWidth, height: 34 };
  const arrowsRect: CanvasRect = {
    x: left + presetWidth + btnGap,
    y: footerY,
    width: presetWidth,
    height: 34,
  };
  const doneRect: CanvasRect = {
    x: left + (presetWidth + btnGap) * 2,
    y: footerY,
    width: doneWidth,
    height: 34,
  };

  drawCanvasButton(ctx, wasdRect, 'WASD + J', 'secondary', isRectHovered(wasdRect, pointer));
  drawCanvasButton(ctx, arrowsRect, 'Arrows + Z', 'secondary', isRectHovered(arrowsRect, pointer));
  drawCanvasButton(ctx, doneRect, 'Done', 'primary', isRectHovered(doneRect, pointer));

  hitboxes.push(
    { id: 'settings-preset-wasd', rect: wasdRect, action: { type: 'apply-preset', preset: 'wasd' } },
    {
      id: 'settings-preset-arrows',
      rect: arrowsRect,
      action: { type: 'apply-preset', preset: 'arrows' },
    },
    { id: 'settings-done', rect: doneRect, action: { type: 'close-settings' } }
  );
}

function formatSignedDelta(delta: number): string {
  const sign = delta >= 0 ? '+' : '';
  return `${sign}${delta.toFixed(2)}`;
}

function formatDurationClock(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

function resolveTierAccentColor(tier: DifficultyTier): string {
  if (tier === 'RECRUIT') {
    return '#34d399';
  }
  if (tier === 'STANDARD') {
    return '#38bdf8';
  }
  if (tier === 'VETERAN') {
    return '#fbbf24';
  }
  if (tier === 'ACE') {
    return '#fb923c';
  }
  return '#f43f5e';
}

function drawKeyValueRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string,
  valueColor: string,
  subLabel?: string
): void {
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 10.5px "DM Sans", sans-serif';
  ctx.fillText(label, x, y, width - 66);

  if (subLabel) {
    ctx.fillStyle = '#64748b';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillText(subLabel, x, y + 13, width - 66);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = valueColor;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText(value, x + width, y);
}

function renderScoreBreakdownColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  hud: HudSnapshot,
  summary: StageClearSummary | null
): number {
  let cursorY = y;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillText('XP BREAKDOWN', x, cursorY);
  cursorY += 15;

  const combatScore = summary ? summary.combatScore : 0;
  const turretScore = summary ? summary.turretScore : 0;
  const bonusScore = summary ? summary.pickupScore + summary.deflectScore : 0;
  const bossBounty = summary ? summary.bossBounty : 2500 + hud.stageNumber * 1000;
  const stageTotal = summary ? summary.stageTotalScore : hud.score;
  const stageKills = summary ? summary.stageEnemiesDefeated : hud.enemiesDefeated;
  const turretKills = summary ? summary.stageTurretsDestroyed : 0;
  const pickups = summary ? summary.stagePickupsCollected : 0;
  const deflects = summary ? summary.stageDeflections : 0;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Hostiles (${formatLocaleNumber(stageKills)})`,
    `+${formatLocaleNumber(combatScore)}`,
    '#f8fafc'
  );
  cursorY += 18;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Boss Turrets (${formatLocaleNumber(turretKills)} × 600)`,
    `+${formatLocaleNumber(turretScore)}`,
    '#e2e8f0'
  );
  cursorY += 18;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Pickups (${formatLocaleNumber(pickups)}) & Deflect (${formatLocaleNumber(deflects)})`,
    `+${formatLocaleNumber(bonusScore)}`,
    '#7dd3fc'
  );
  cursorY += 18;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Boss Bounty (2,500 + 1k×S${formatLocaleNumber(hud.stageNumber)})`,
    `+${formatLocaleNumber(bossBounty)}`,
    '#fde047'
  );
  cursorY += 20;

  ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.fillRect(x, cursorY, width, 1);
  cursorY += 8;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    'Sector Earned',
    `+${formatLocaleNumber(stageTotal)}`,
    '#34d399'
  );
  cursorY += 19;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10.5px "DM Sans", sans-serif';
  ctx.fillText('Total XP', x, cursorY + 1);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(formatLocaleNumber(hud.score), x + width, cursorY - 1);

  return cursorY + 20;
}

function renderDifficultyMathColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  summary: StageClearSummary | null
): number {
  let cursorY = y;
  const metrics = summary?.performance ?? null;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillText('ADAPTIVE DIFFICULTY MATH', x, cursorY);

  if (metrics) {
    const tierColor = resolveTierAccentColor(metrics.tier);
    ctx.textAlign = 'right';
    ctx.fillStyle = tierColor;
    ctx.fillText(metrics.tier, x + width, cursorY);
  }
  cursorY += 15;

  if (!metrics) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 10.5px "DM Sans", sans-serif';
    ctx.fillText('Baseline rank calibration active.', x, cursorY);
    return cursorY + 24;
  }

  const accColor = metrics.accuracyDelta >= 0 ? '#34d399' : '#fb7185';
  const ttkColor = metrics.lethalityDelta >= 0 ? '#34d399' : '#fb7185';
  const survColor = metrics.survivalDelta >= 0 ? '#34d399' : '#fb7185';
  const netColor = metrics.netDelta >= 0 ? '#fbbf24' : '#38bdf8';

  const hitRatePct = formatLocalePercent(metrics.hitRate);
  const baseHitPct = formatLocalePercent(BASELINE_HIT_RATE);
  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Hit Rate ${hitRatePct}`,
    formatSignedDelta(metrics.accuracyDelta),
    accColor,
    `${formatLocaleNumber(metrics.shotsHit)}/${formatLocaleNumber(metrics.shotsFired)} vs ${baseHitPct} × 0.34`
  );
  cursorY += 27;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Avg TTK ${metrics.averageTimeToKill.toFixed(1)}s`,
    formatSignedDelta(metrics.lethalityDelta),
    ttkColor,
    `${BASELINE_TIME_TO_KILL.toFixed(1)}s base · ${formatLocaleNumber(metrics.enemiesKilled)} kills × 0.075`
  );
  cursorY += 27;

  const deathSummary =
    metrics.deaths === 0
      ? `0 deaths (${formatDurationClock(metrics.stageDuration)}) clean`
      : `${formatLocaleNumber(metrics.deaths)} death · ${metrics.deathsPerMinute.toFixed(1)}/min`;
  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    'Survival',
    formatSignedDelta(metrics.survivalDelta),
    survColor,
    deathSummary
  );
  cursorY += 28;

  ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.fillRect(x, cursorY, width, 1);
  cursorY += 7;

  drawKeyValueRow(
    ctx,
    x,
    cursorY,
    width,
    `Rank ${metrics.previousRank.toFixed(2)} → ${metrics.newRank.toFixed(2)}`,
    formatSignedDelta(metrics.netDelta),
    netColor
  );
  cursorY += 17;

  const cellGap = 6;
  const cellWidth = (width - cellGap * 2) / 3;
  const scalingStats = [
    { label: 'SPAWN', value: `${metrics.spawnDensityMultiplier.toFixed(2)}×`, color: '#fbbf24' },
    { label: 'SPEED', value: `${metrics.enemySpeedMultiplier.toFixed(2)}×`, color: '#38bdf8' },
    { label: 'FIRE', value: `${metrics.enemyFireRateMultiplier.toFixed(2)}×`, color: '#f472b6' },
  ];

  for (let index = 0; index < scalingStats.length; index++) {
    const stat = scalingStats[index];
    const cellX = x + index * (cellWidth + cellGap);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cellX, cursorY, cellWidth, 30, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.fillText(stat.label, cellX + cellWidth / 2, cursorY + 4);

    ctx.fillStyle = stat.color;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(stat.value, cellX + cellWidth / 2, cursorY + 15);
  }

  return cursorY + 34;
}

function renderStageClearScreen(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[]
): void {
  const isWideLayout = bounds.width >= 560;
  const summary = hud.stageClearSummary;
  const currentIdx = ORIENTATION_SEQUENCE.indexOf(hud.orientation);
  const nextOrientation = ORIENTATION_SEQUENCE[(currentIdx + 1) % ORIENTATION_SEQUENCE.length];

  if (isWideLayout) {
    const panelWidth = Math.min(bounds.width - 32, 576);
    const panelHeight = Math.min(bounds.height - 48, 304);
    const panelRect: CanvasRect = {
      x: (bounds.width - panelWidth) / 2,
      y: Math.max(40, (bounds.height - panelHeight) / 2 + 10),
      width: panelWidth,
      height: panelHeight,
    };

    drawPanel(ctx, panelRect, 'rgba(16, 185, 129, 0.6)');

    const pad = 18;
    const left = panelRect.x + pad;
    const innerWidth = panelWidth - pad * 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#34d399';
    ctx.font = '600 10.5px "DM Sans", sans-serif';
    ctx.fillText(
      `Stage ${formatLocaleNumber(hud.stageNumber)} · ${hud.biomeName}`,
      left,
      panelRect.y + 14
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillText('Sector Cleared', left, panelRect.y + 29);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 10px "DM Sans", sans-serif';
    ctx.fillText('Next Stage Vector', left + innerWidth, panelRect.y + 15);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 12.5px "DM Sans", sans-serif';
    ctx.fillText(
      `Stage ${formatLocaleNumber(hud.stageNumber + 1)} · ${ORIENTATION_LABELS[nextOrientation]}`,
      left + innerWidth,
      panelRect.y + 31
    );

    const headerRuleY = panelRect.y + 60;
    ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.fillRect(left, headerRuleY, innerWidth, 1);

    const columnGap = 22;
    const leftColWidth = Math.floor((innerWidth - columnGap) * 0.48);
    const rightColWidth = innerWidth - columnGap - leftColWidth;
    const rightColX = left + leftColWidth + columnGap;
    const bodyY = headerRuleY + 11;

    renderScoreBreakdownColumn(ctx, left, bodyY, leftColWidth, hud, summary);

    ctx.fillStyle = 'rgba(51, 65, 85, 0.65)';
    ctx.fillRect(left + leftColWidth + columnGap / 2, bodyY, 1, 160);

    renderDifficultyMathColumn(ctx, rightColX, bodyY, rightColWidth, summary);

    const footerY = panelRect.y + panelHeight - 52;
    ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.fillRect(left, footerY - 8, innerWidth, 1);

    const nextRect: CanvasRect = {
      x: left,
      y: footerY,
      width: innerWidth,
      height: 36,
    };
    drawCanvasButton(ctx, nextRect, 'Next Stage', 'primary', isRectHovered(nextRect, pointer));
    hitboxes.push({ id: 'clear-next', rect: nextRect, action: { type: 'next-stage' } });
    return;
  }

  const panelWidth = Math.min(bounds.width - 24, 348);
  const panelHeight = Math.min(bounds.height - 52, 448);
  const panelRect: CanvasRect = {
    x: (bounds.width - panelWidth) / 2,
    y: Math.max(42, (bounds.height - panelHeight) / 2 + 10),
    width: panelWidth,
    height: panelHeight,
  };

  drawPanel(ctx, panelRect, 'rgba(16, 185, 129, 0.6)');

  const pad = 16;
  const left = panelRect.x + pad;
  const innerWidth = panelWidth - pad * 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#34d399';
  ctx.font = '600 10.5px "DM Sans", sans-serif';
  ctx.fillText(
    `Stage ${formatLocaleNumber(hud.stageNumber)} · ${hud.biomeName}`,
    left,
    panelRect.y + 14
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "Chakra Petch", sans-serif';
  ctx.fillText('Sector Cleared', left, panelRect.y + 29);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.fillRect(left, panelRect.y + 60, innerWidth, 1);

  const afterScoreY = renderScoreBreakdownColumn(
    ctx,
    left,
    panelRect.y + 69,
    innerWidth,
    hud,
    summary
  );

  ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
  ctx.fillRect(left, afterScoreY + 4, innerWidth, 1);

  const afterDiffY = renderDifficultyMathColumn(ctx, left, afterScoreY + 12, innerWidth, summary);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10px "DM Sans", sans-serif';
  ctx.fillText('Next Stage Vector', left, Math.min(afterDiffY + 4, panelRect.y + panelHeight - 76));

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 11.5px "DM Sans", sans-serif';
  ctx.fillText(
    `Stage ${formatLocaleNumber(hud.stageNumber + 1)} · ${ORIENTATION_LABELS[nextOrientation]}`,
    left + innerWidth,
    Math.min(afterDiffY + 3, panelRect.y + panelHeight - 77)
  );

  const nextRect: CanvasRect = {
    x: left,
    y: panelRect.y + panelHeight - 50,
    width: innerWidth,
    height: 36,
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
  const isDailyRun = hud.runMode === 'daily';
  const displayedBest = isDailyRun ? hud.dailyHighScore : hud.highScore;
  const isNewRecord = hud.score > 0 && hud.score >= displayedBest;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = isDailyRun ? '#38bdf8' : '#fb7185';
  ctx.font = '600 11px "DM Sans", sans-serif';
  const headerTag = isDailyRun
    ? `Daily ${hud.dailyDateKey} · Seed #${hud.dailySeed}`
    : isNewRecord
      ? 'New Best XP'
      : `Reached Stage ${formatLocaleNumber(hud.stageNumber)}`;
  ctx.fillText(headerTag, left, panelRect.y + 18);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 26px "Chakra Petch", sans-serif';
  ctx.fillText('Game Over', left, panelRect.y + 36);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
  ctx.fillRect(left, panelRect.y + 74, innerWidth, 1);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 10.5px "DM Sans", sans-serif';
  ctx.fillText('Run XP', left, panelRect.y + 84);
  ctx.fillText(isDailyRun ? 'Daily Best' : 'Best XP', midX, panelRect.y + 84);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(formatLocaleNumber(hud.score), left, panelRect.y + 100);

  ctx.fillStyle = '#f8fafc';
  ctx.fillText(formatLocaleNumber(displayedBest), midX, panelRect.y + 100);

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
