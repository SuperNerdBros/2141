import { formatLocaleNumber, formatLocalePercent } from '@/lib/utils';
import { formatKeyCodeLabel } from '../controlBindings';
import type { HudSnapshot } from '../types';
import { isRectHovered } from './atoms';
import type { CanvasButtonHitbox, CanvasPointerState, CanvasRect } from './types';

export const RTYPE_BOTTOM_BAR_HEIGHT = 28;

const WAVE_READY_THRESHOLD = 0.45;
const FULL_CHARGE_THRESHOLD = 0.98;

export function renderRTypeBottomBar(
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  hud: HudSnapshot,
  pointer: CanvasPointerState,
  hitboxes: CanvasButtonHitbox[],
  elapsedTime: number
): void {
  const barTop = viewportHeight - RTYPE_BOTTOM_BAR_HEIGHT;
  const centerY = barTop + RTYPE_BOTTOM_BAR_HEIGHT / 2;
  const isWide = viewportWidth >= 560;
  const isCompact = viewportWidth < 400;

  ctx.save();

  // Classic R-Type II dark arcade footer strip
  ctx.fillStyle = 'rgba(5, 9, 18, 0.92)';
  ctx.fillRect(0, barTop, viewportWidth, RTYPE_BOTTOM_BAR_HEIGHT);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, barTop, viewportWidth, 1);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(0, barTop + 1, viewportWidth, 1);

  const charge = Math.max(0, Math.min(1, hud.chargeRatio));
  const isWaveReady = charge >= WAVE_READY_THRESHOLD;
  const isFullCharge = charge >= FULL_CHARGE_THRESHOLD;
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 10);

  // 1. Centerpiece: R-Type II BEAM gauge
  const beamLabelWidth = isCompact ? 38 : 48;
  const beamGaugeWidth = isWide
    ? Math.min(240, Math.floor(viewportWidth * 0.34))
    : isCompact
      ? Math.max(96, Math.floor(viewportWidth * 0.36))
      : 148;
  const statusWidth = isWide ? 62 : 36;
  const totalBeamWidth = beamLabelWidth + beamGaugeWidth + statusWidth + 12;
  const beamStartX = Math.floor((viewportWidth - totalBeamWidth) / 2);

  const beamHitRect: CanvasRect = {
    x: beamStartX - 6,
    y: barTop + 2,
    width: totalBeamWidth + 12,
    height: RTYPE_BOTTOM_BAR_HEIGHT - 4,
  };
  const beamHovered = isWaveReady && isRectHovered(beamHitRect, pointer);

  if (beamHovered) {
    ctx.fillStyle = isFullCharge ? 'rgba(250, 204, 21, 0.14)' : 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(beamHitRect.x, beamHitRect.y, beamHitRect.width, beamHitRect.height);
  }

  // "BEAM" arcade pixel label
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = isCompact
    ? '700 7px "Press Start 2P", monospace'
    : '700 8px "Press Start 2P", monospace';
  ctx.fillStyle = isFullCharge
    ? pulse > 0.5
      ? '#fef08a'
      : '#facc15'
    : isWaveReady
      ? '#38bdf8'
      : '#94a3b8';
  ctx.fillText('BEAM', beamStartX, centerY + 0.5);

  // R-Type II framed horizontal gauge recess
  const gaugeX = beamStartX + beamLabelWidth;
  const gaugeHeight = 11;
  const gaugeY = Math.floor(centerY - gaugeHeight / 2);

  ctx.fillStyle = '#020617';
  ctx.fillRect(gaugeX, gaugeY, beamGaugeWidth, gaugeHeight);

  // Filled beam energy with classic 2-tone specular stripe
  const fillWidth = Math.floor((beamGaugeWidth - 2) * charge);
  if (fillWidth > 0) {
    if (isFullCharge) {
      ctx.fillStyle = pulse > 0.45 ? '#facc15' : '#f97316';
      ctx.fillRect(gaugeX + 1, gaugeY + 1, fillWidth, gaugeHeight - 2);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(gaugeX + 1, gaugeY + 2, fillWidth, 2);
    } else if (isWaveReady) {
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(gaugeX + 1, gaugeY + 1, fillWidth, gaugeHeight - 2);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(gaugeX + 1, gaugeY + 2, fillWidth, 2);
    } else {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(gaugeX + 1, gaugeY + 1, fillWidth, gaugeHeight - 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(gaugeX + 1, gaugeY + 2, fillWidth, 2);
    }
  }

  // Subtle R-Type II segment ticks + 45% Level 1 threshold notch
  const segmentCount = 10;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  for (let seg = 1; seg < segmentCount; seg += 1) {
    const tickX = Math.floor(gaugeX + (beamGaugeWidth * seg) / segmentCount);
    ctx.fillRect(tickX, gaugeY + 1, 1, gaugeHeight - 2);
  }
  const thresholdX = Math.floor(gaugeX + beamGaugeWidth * WAVE_READY_THRESHOLD);
  ctx.fillStyle = isWaveReady ? '#f8fafc' : '#64748b';
  ctx.fillRect(thresholdX, gaugeY - 1, 1.5, gaugeHeight + 2);

  // Outer metallic bevel border
  ctx.strokeStyle = isFullCharge ? '#facc15' : isWaveReady ? '#38bdf8' : '#475569';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(gaugeX + 0.5, gaugeY + 0.5, beamGaugeWidth - 1, gaugeHeight - 1);

  // Status readout to the right of the gauge
  const statusX = gaugeX + beamGaugeWidth + 7;
  ctx.textAlign = 'left';
  ctx.font = '700 8px "JetBrains Mono", monospace';
  const waveKey = formatKeyCodeLabel(hud.controlBindings.wave);
  let statusText = formatLocalePercent(charge);
  let statusColor = '#64748b';
  if (isFullCharge) {
    statusText = isWide ? `MAX [${waveKey}]` : 'MAX!';
    statusColor = '#fde047';
  } else if (isWaveReady) {
    statusText = isWide ? `RDY [${waveKey}]` : 'RDY';
    statusColor = '#7dd3fc';
  }
  ctx.fillStyle = statusColor;
  ctx.fillText(statusText, statusX, centerY + 0.5);

  hitboxes.push({
    id: 'touch-wave',
    rect: beamHitRect,
    action: { type: 'fire-wave' },
    disabled: !isWaveReady,
  });

  // 2. Left side: Stage progress track (in-game arcade sector bar)
  const leftMargin = 10;
  const maxLeftSpace = beamStartX - leftMargin - 14;
  if (maxLeftSpace >= 76) {
    const stageTag =
      hud.runMode === 'daily'
        ? 'DAILY'
        : `STG ${String(hud.stageNumber).padStart(2, '0')}`;
    ctx.textAlign = 'left';
    ctx.font = '700 7.5px "Press Start 2P", monospace';
    ctx.fillStyle = hud.bossActive ? '#fb7185' : '#94a3b8';
    ctx.fillText(stageTag, leftMargin, centerY + 0.5);

    const tagWidth = 52;
    const trackX = leftMargin + tagWidth;
    const trackWidth = Math.min(110, maxLeftSpace - tagWidth - 8);
    if (trackWidth >= 34) {
      if (hud.bossActive) {
        ctx.fillStyle = pulse > 0.5 ? '#fb7185' : '#f43f5e';
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.fillText('BOSS', trackX, centerY + 0.5);
      } else {
        const progress = Math.max(0, Math.min(1, hud.stageProgress));
        const trackY = Math.floor(centerY - 2);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(trackX, trackY, trackWidth, 4);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.strokeRect(trackX + 0.5, trackY + 0.5, trackWidth - 1, 3);

        const doneWidth = Math.floor(trackWidth * progress);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(trackX + 1, trackY + 1, Math.max(0, doneWidth - 1), 2);

        // Moving ship pip
        const pipX = trackX + doneWidth;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(pipX - 1.5, trackY - 2, 3, 8);

        // Boss diamond marker at end of track
        const bossX = trackX + trackWidth;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(bossX, centerY - 4);
        ctx.lineTo(bossX + 4, centerY);
        ctx.lineTo(bossX, centerY + 4);
        ctx.lineTo(bossX - 4, centerY);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // 3. Right side: Compact Force Pod toggle (only when equipped)
  const rightSpaceStart = beamHitRect.x + beamHitRect.width + 10;
  const availableRight = viewportWidth - rightSpaceStart - 10;
  if (hud.hasForcePod && availableRight >= 64) {
    const podWidth = Math.min(92, availableRight);
    const podRect: CanvasRect = {
      x: viewportWidth - podWidth - 10,
      y: barTop + 4,
      width: podWidth,
      height: RTYPE_BOTTOM_BAR_HEIGHT - 8,
    };
    const podHovered = isRectHovered(podRect, pointer);
    ctx.fillStyle = podHovered ? 'rgba(249, 115, 22, 0.25)' : 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = podHovered ? '#fb923c' : '#ea580c';
    ctx.lineWidth = 1.2;
    ctx.fillRect(podRect.x, podRect.y, podRect.width, podRect.height);
    ctx.strokeRect(podRect.x + 0.5, podRect.y + 0.5, podRect.width - 1, podRect.height - 1);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fdba74';
    ctx.font = '700 8px "JetBrains Mono", monospace';
    const podText = hud.forcePodAttached ? 'POD: ORBIT' : 'POD: DOCK';
    ctx.fillText(podText, podRect.x + podRect.width / 2, centerY + 0.5);

    hitboxes.push({
      id: 'touch-pod',
      rect: podRect,
      action: { type: 'toggle-pod' },
    });
  } else if (isWide && availableRight >= 64) {
    const stagePct = formatLocaleNumber(hud.enemiesDefeated);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillText(`KILLS ${stagePct}`, viewportWidth - 12, centerY + 0.5);
  }

  ctx.restore();
}
