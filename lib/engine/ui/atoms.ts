import type { CanvasPointerState, CanvasRect } from './types';

export type CanvasButtonTone = 'primary' | 'secondary' | 'ghost' | 'accent-sky' | 'accent-orange';

export function isPointInsideRect(x: number, y: number, rect: CanvasRect): boolean {
  const insideHorizontal = x >= rect.x && x <= rect.x + rect.width;
  const insideVertical = y >= rect.y && y <= rect.y + rect.height;
  return insideHorizontal && insideVertical;
}

export function isRectHovered(rect: CanvasRect, pointer: CanvasPointerState): boolean {
  return isPointInsideRect(pointer.x, pointer.y, rect);
}

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  rect: CanvasRect,
  borderColor: string,
  fillColor = 'rgba(14, 20, 36, 0.94)'
): void {
  ctx.save();
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCanvasButton(
  ctx: CanvasRenderingContext2D,
  rect: CanvasRect,
  label: string,
  tone: CanvasButtonTone,
  hovered: boolean,
  disabled = false
): void {
  ctx.save();
  ctx.globalAlpha = disabled ? 0.42 : 1;

  let fillStyle = '#1e293b';
  let strokeStyle = '#334155';
  let textStyle = '#f1f5f9';

  if (tone === 'primary') {
    fillStyle = hovered && !disabled ? '#fbbf24' : '#f59e0b';
    strokeStyle = '#fcd34d';
    textStyle = '#090d16';
  } else if (tone === 'secondary') {
    fillStyle = hovered && !disabled ? '#334155' : '#1e293b';
    strokeStyle = '#475569';
    textStyle = '#f8fafc';
  } else if (tone === 'ghost') {
    fillStyle = hovered && !disabled ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.2)';
    strokeStyle = hovered && !disabled ? '#475569' : 'rgba(71, 85, 105, 0.4)';
    textStyle = '#cbd5e1';
  } else if (tone === 'accent-sky') {
    fillStyle = hovered && !disabled ? 'rgba(14, 165, 233, 0.35)' : 'rgba(15, 23, 42, 0.88)';
    strokeStyle = '#38bdf8';
    textStyle = '#e0f2fe';
  } else if (tone === 'accent-orange') {
    fillStyle = hovered && !disabled ? 'rgba(249, 115, 22, 0.32)' : 'rgba(15, 23, 42, 0.88)';
    strokeStyle = '#f97316';
    textStyle = '#fed7aa';
  }

  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textStyle;
  ctx.font = '700 13px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 0.5);
  ctx.restore();
}

export function drawMeterBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  ratio: number,
  fillColor: string
): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 2);
  ctx.fill();

  if (clamped > 0) {
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(2, width * clamped), height, 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHeartGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.45);
  ctx.bezierCurveTo(
    cx - size * 0.7,
    cy,
    cx - size * 0.65,
    cy - size * 0.55,
    cx,
    cy - size * 0.15
  );
  ctx.bezierCurveTo(
    cx + size * 0.65,
    cy - size * 0.55,
    cx + size * 0.7,
    cy,
    cx,
    cy + size * 0.45
  );
  ctx.fill();
  ctx.restore();
}

export function drawShieldGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.5);
  ctx.lineTo(cx + size * 0.44, cy - size * 0.25);
  ctx.lineTo(cx + size * 0.36, cy + size * 0.2);
  ctx.lineTo(cx, cy + size * 0.52);
  ctx.lineTo(cx - size * 0.36, cy + size * 0.2);
  ctx.lineTo(cx - size * 0.44, cy - size * 0.25);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function drawSpeakerGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  muted: boolean,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 2.5);
  ctx.lineTo(cx - 2.5, cy - 2.5);
  ctx.lineTo(cx + 1.5, cy - 5.5);
  ctx.lineTo(cx + 1.5, cy + 5.5);
  ctx.lineTo(cx - 2.5, cy + 2.5);
  ctx.lineTo(cx - 6, cy + 2.5);
  ctx.closePath();
  ctx.fill();

  if (muted) {
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - 3);
    ctx.lineTo(cx + 8, cy + 3);
    ctx.moveTo(cx + 8, cy - 3);
    ctx.lineTo(cx + 4, cy + 3);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx + 2.5, cy, 4.2, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPauseGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(cx - 4, cy - 5, 2.8, 10);
  ctx.fillRect(cx + 1.2, cy - 5, 2.8, 10);
  ctx.restore();
}

export function drawGearGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;

  for (let index = 0; index < 8; index++) {
    const angle = (index * Math.PI) / 4;
    ctx.save();
    ctx.rotate(angle);
    ctx.fillRect(-1.2, -7.2, 2.4, 2.6);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawWifiGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';

  const startAngle = -Math.PI * 0.78;
  const endAngle = -Math.PI * 0.22;

  for (const radius of [9.5, 6.2, 3.2]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, startAngle, endAngle);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0.4, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawArcadeOptionButton(
  ctx: CanvasRenderingContext2D,
  rect: CanvasRect,
  label: string,
  selected: boolean,
  hovered: boolean
): void {
  ctx.save();
  const isHighlighted = selected || hovered;

  ctx.fillStyle = selected
    ? 'rgba(245, 158, 11, 0.22)'
    : hovered
      ? 'rgba(56, 189, 248, 0.14)'
      : 'rgba(10, 16, 32, 0.72)';
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

  ctx.strokeStyle = selected ? '#fbbf24' : hovered ? '#38bdf8' : '#334155';
  ctx.lineWidth = selected ? 2 : 1.5;
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);

  if (selected) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(rect.x + 2, rect.y + 2, rect.width - 4, 2);
  }

  ctx.fillStyle = selected ? '#fef08a' : isHighlighted ? '#e0f2fe' : '#94a3b8';
  ctx.font = '700 8.5px "Press Start 2P", "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    label.toUpperCase(),
    rect.x + rect.width / 2,
    rect.y + rect.height / 2 + 1,
    Math.max(16, rect.width - 8)
  );
  ctx.restore();
}

export function drawArcadeStartButton(
  ctx: CanvasRenderingContext2D,
  rect: CanvasRect,
  label: string,
  hovered: boolean,
  elapsedTime: number
): void {
  const pulse = 0.5 + Math.sin(elapsedTime * 5.2) * 0.5;
  const blinkHighlight = Math.floor(elapsedTime * 3.4) % 2 === 0;

  ctx.save();
  const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.height);
  if (hovered) {
    gradient.addColorStop(0, '#fde047');
    gradient.addColorStop(1, '#f59e0b');
  } else {
    gradient.addColorStop(0, '#f59e0b');
    gradient.addColorStop(1, '#d97706');
  }

  ctx.shadowColor = `rgba(251, 191, 36, ${0.35 + pulse * 0.4})`;
  ctx.shadowBlur = hovered ? 20 : 12 + pulse * 8;
  ctx.fillStyle = gradient;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(rect.x + 2, rect.y + 2, rect.width - 4, 3);
  ctx.fillStyle = 'rgba(120, 53, 15, 0.55)';
  ctx.fillRect(rect.x + 2, rect.y + rect.height - 4, rect.width - 4, 2);

  ctx.strokeStyle = blinkHighlight || hovered ? '#fef9c3' : '#fcd34d';
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);

  ctx.fillStyle = '#090d16';
  ctx.font = '700 11.5px "Press Start 2P", "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1);
  ctx.restore();
}

export function drawPixelSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha: number,
  color: string
): void {
  if (alpha <= 0.05) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const arm = Math.max(2, Math.round(size));
  const thickness = Math.max(1, Math.round(size * 0.28));
  ctx.fillRect(Math.round(x - arm), Math.round(y - thickness / 2), arm * 2, thickness);
  ctx.fillRect(Math.round(x - thickness / 2), Math.round(y - arm), thickness, arm * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(x - thickness), Math.round(y - thickness), thickness * 2, thickness * 2);
  ctx.restore();
}
