import type { Bounds, StageOrientation, Vector2 } from './types';

export interface OrientationVectors {
  forward: Vector2;
  scroll: Vector2;
  cross: Vector2;
  shipAngle: number;
  isHorizontal: boolean;
}

const DIAGONAL_UNIT = Math.SQRT1_2;

export function isSideScrollOrientation(orientation: StageOrientation): boolean {
  return orientation === 'horizontal' || orientation === 'horizontal-reverse';
}

export function isReverseHorizontalOrientation(orientation: StageOrientation): boolean {
  return orientation === 'horizontal-reverse';
}

export function isDiagonalOrientation(orientation: StageOrientation): boolean {
  return (
    orientation === 'diagonal-ne' ||
    orientation === 'diagonal-nw' ||
    orientation === 'diagonal-sw' ||
    orientation === 'diagonal-se'
  );
}

export function getOrientationVectors(orientation: StageOrientation): OrientationVectors {
  if (orientation === 'horizontal') {
    return {
      forward: { x: 1, y: 0 },
      scroll: { x: -1, y: 0 },
      cross: { x: 0, y: 1 },
      shipAngle: 0,
      isHorizontal: true,
    };
  }

  if (orientation === 'horizontal-reverse') {
    return {
      forward: { x: -1, y: 0 },
      scroll: { x: 1, y: 0 },
      cross: { x: 0, y: 1 },
      shipAngle: Math.PI,
      isHorizontal: true,
    };
  }

  if (orientation === 'bottom-to-top') {
    return {
      forward: { x: 0, y: -1 },
      scroll: { x: 0, y: 1 },
      cross: { x: 1, y: 0 },
      shipAngle: -Math.PI / 2,
      isHorizontal: false,
    };
  }

  if (orientation === 'top-to-bottom') {
    return {
      forward: { x: 0, y: 1 },
      scroll: { x: 0, y: -1 },
      cross: { x: 1, y: 0 },
      shipAngle: Math.PI / 2,
      isHorizontal: false,
    };
  }

  if (orientation === 'diagonal-ne') {
    return {
      forward: { x: DIAGONAL_UNIT, y: -DIAGONAL_UNIT },
      scroll: { x: -DIAGONAL_UNIT, y: DIAGONAL_UNIT },
      cross: { x: DIAGONAL_UNIT, y: DIAGONAL_UNIT },
      shipAngle: -Math.PI / 4,
      isHorizontal: false,
    };
  }

  if (orientation === 'diagonal-nw') {
    return {
      forward: { x: -DIAGONAL_UNIT, y: -DIAGONAL_UNIT },
      scroll: { x: DIAGONAL_UNIT, y: DIAGONAL_UNIT },
      cross: { x: DIAGONAL_UNIT, y: -DIAGONAL_UNIT },
      shipAngle: (-3 * Math.PI) / 4,
      isHorizontal: false,
    };
  }

  if (orientation === 'diagonal-sw') {
    return {
      forward: { x: -DIAGONAL_UNIT, y: DIAGONAL_UNIT },
      scroll: { x: DIAGONAL_UNIT, y: -DIAGONAL_UNIT },
      cross: { x: -DIAGONAL_UNIT, y: -DIAGONAL_UNIT },
      shipAngle: (3 * Math.PI) / 4,
      isHorizontal: false,
    };
  }

  return {
    forward: { x: DIAGONAL_UNIT, y: DIAGONAL_UNIT },
    scroll: { x: -DIAGONAL_UNIT, y: -DIAGONAL_UNIT },
    cross: { x: -DIAGONAL_UNIT, y: DIAGONAL_UNIT },
    shipAngle: Math.PI / 4,
    isHorizontal: false,
  };
}

export function getAxisLengths(orientation: StageOrientation, bounds: Bounds): {
  alongLength: number;
  crossLength: number;
} {
  if (isSideScrollOrientation(orientation)) {
    return {
      alongLength: bounds.width,
      crossLength: bounds.height,
    };
  }

  if (isDiagonalOrientation(orientation)) {
    const shortAxis = Math.min(bounds.width, bounds.height);
    const longAxis = Math.max(bounds.width, bounds.height);
    const aspectBonus = longAxis - shortAxis;
    return {
      alongLength: Math.round(shortAxis * 1.2 + aspectBonus * 0.16),
      crossLength: Math.round(shortAxis * 1.18 + aspectBonus * 0.14),
    };
  }

  return {
    alongLength: bounds.height,
    crossLength: bounds.width,
  };
}

function getDiagonalOrigin(orientation: StageOrientation, bounds: Bounds): Vector2 {
  const vectors = getOrientationVectors(orientation);
  const { alongLength, crossLength } = getAxisLengths(orientation, bounds);
  return {
    x:
      bounds.width * 0.5 -
      vectors.forward.x * (alongLength * 0.5) -
      vectors.cross.x * (crossLength * 0.5),
    y:
      bounds.height * 0.5 -
      vectors.forward.y * (alongLength * 0.5) -
      vectors.cross.y * (crossLength * 0.5),
  };
}

export function toWorldPoint(
  orientation: StageOrientation,
  bounds: Bounds,
  alongRatio: number,
  crossRatio: number
): Vector2 {
  const { alongLength, crossLength } = getAxisLengths(orientation, bounds);
  return toWorldFromDistance(
    orientation,
    bounds,
    alongLength * alongRatio,
    crossLength * crossRatio
  );
}

export function toWorldFromDistance(
  orientation: StageOrientation,
  bounds: Bounds,
  aheadPixels: number,
  crossPixels: number
): Vector2 {
  if (orientation === 'horizontal') {
    return { x: aheadPixels, y: crossPixels };
  }

  if (orientation === 'horizontal-reverse') {
    return { x: bounds.width - aheadPixels, y: crossPixels };
  }

  if (orientation === 'bottom-to-top') {
    return { x: crossPixels, y: bounds.height - aheadPixels };
  }

  if (orientation === 'top-to-bottom') {
    return { x: crossPixels, y: aheadPixels };
  }

  const vectors = getOrientationVectors(orientation);
  const origin = getDiagonalOrigin(orientation, bounds);
  return {
    x: origin.x + vectors.forward.x * aheadPixels + vectors.cross.x * crossPixels,
    y: origin.y + vectors.forward.y * aheadPixels + vectors.cross.y * crossPixels,
  };
}

export function getAlongAndCrossCoordinates(
  orientation: StageOrientation,
  bounds: Bounds,
  x: number,
  y: number
): { along: number; cross: number } {
  if (orientation === 'horizontal') {
    return { along: x, cross: y };
  }

  if (orientation === 'horizontal-reverse') {
    return { along: bounds.width - x, cross: y };
  }

  if (orientation === 'bottom-to-top') {
    return { along: bounds.height - y, cross: x };
  }

  if (orientation === 'top-to-bottom') {
    return { along: y, cross: x };
  }

  const vectors = getOrientationVectors(orientation);
  const origin = getDiagonalOrigin(orientation, bounds);
  const relX = x - origin.x;
  const relY = y - origin.y;
  return {
    along: relX * vectors.forward.x + relY * vectors.forward.y,
    cross: relX * vectors.cross.x + relY * vectors.cross.y,
  };
}
