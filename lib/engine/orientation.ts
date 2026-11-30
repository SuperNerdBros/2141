import type { Bounds, StageOrientation, Vector2 } from './types';

export interface OrientationVectors {
  forward: Vector2;
  scroll: Vector2;
  cross: Vector2;
  shipAngle: number;
  isHorizontal: boolean;
}

export function getOrientationVectors(orientation: StageOrientation): OrientationVectors {
  const isHorizontal = orientation === 'horizontal';
  const isBottomToTop = orientation === 'bottom-to-top';

  if (isHorizontal) {
    return {
      forward: { x: 1, y: 0 },
      scroll: { x: -1, y: 0 },
      cross: { x: 0, y: 1 },
      shipAngle: 0,
      isHorizontal: true,
    };
  }

  if (isBottomToTop) {
    return {
      forward: { x: 0, y: -1 },
      scroll: { x: 0, y: 1 },
      cross: { x: 1, y: 0 },
      shipAngle: -Math.PI / 2,
      isHorizontal: false,
    };
  }

  return {
    forward: { x: 0, y: 1 },
    scroll: { x: 0, y: -1 },
    cross: { x: 1, y: 0 },
    shipAngle: Math.PI / 2,
    isHorizontal: false,
  };
}

export function getAxisLengths(orientation: StageOrientation, bounds: Bounds): {
  alongLength: number;
  crossLength: number;
} {
  const isHorizontal = orientation === 'horizontal';
  return {
    alongLength: isHorizontal ? bounds.width : bounds.height,
    crossLength: isHorizontal ? bounds.height : bounds.width,
  };
}

export function toWorldPoint(
  orientation: StageOrientation,
  bounds: Bounds,
  alongRatio: number,
  crossRatio: number
): Vector2 {
  const isHorizontal = orientation === 'horizontal';
  const isBottomToTop = orientation === 'bottom-to-top';

  if (isHorizontal) {
    return {
      x: bounds.width * alongRatio,
      y: bounds.height * crossRatio,
    };
  }

  if (isBottomToTop) {
    return {
      x: bounds.width * crossRatio,
      y: bounds.height * (1 - alongRatio),
    };
  }

  return {
    x: bounds.width * crossRatio,
    y: bounds.height * alongRatio,
  };
}

export function toWorldFromDistance(
  orientation: StageOrientation,
  bounds: Bounds,
  aheadPixels: number,
  crossPixels: number
): Vector2 {
  const isHorizontal = orientation === 'horizontal';
  const isBottomToTop = orientation === 'bottom-to-top';

  if (isHorizontal) {
    return { x: aheadPixels, y: crossPixels };
  }

  if (isBottomToTop) {
    return { x: crossPixels, y: bounds.height - aheadPixels };
  }

  return { x: crossPixels, y: aheadPixels };
}

export function getAlongAndCrossCoordinates(
  orientation: StageOrientation,
  bounds: Bounds,
  x: number,
  y: number
): { along: number; cross: number } {
  const isHorizontal = orientation === 'horizontal';
  const isBottomToTop = orientation === 'bottom-to-top';

  if (isHorizontal) {
    return { along: x, cross: y };
  }

  if (isBottomToTop) {
    return { along: bounds.height - y, cross: x };
  }

  return { along: y, cross: x };
}
