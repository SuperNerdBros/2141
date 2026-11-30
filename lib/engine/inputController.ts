import { TOUCH_SENSITIVITY } from './constants';
import {
  DEFAULT_CONTROL_BINDINGS,
  isCodeBoundToAnyAction,
  isCodeMatchingBinding,
  normalizeBindingCode,
  type ControlBindings,
} from './controlBindings';
import type { Bounds, InputState } from './types';
import type { CanvasPointerState } from './ui/types';

export interface InputControllerHandlers {
  getLogicalBounds: () => Bounds;
  onPauseRequested: () => void;
  onConfirmRequested: () => void;
  onUiPointerDown: (logicalX: number, logicalY: number) => boolean;
}

const DOUBLE_TAP_WINDOW_MS = 320;
const DOUBLE_TAP_MAX_DISTANCE = 72;

export function createInitialInputState(): InputState {
  return {
    pointerActive: false,
    pointerId: null,
    lastPointerX: 0,
    lastPointerY: 0,
    accumulatedDeltaX: 0,
    accumulatedDeltaY: 0,
    keyUp: false,
    keyDown: false,
    keyLeft: false,
    keyRight: false,
    fireHeld: false,
    chargeHeld: false,
    wavePulseRequested: false,
    podToggleRequested: false,
    barrelRollRequested: false,
  };
}

export class InputController {
  private readonly state: InputState;
  private readonly pointer: CanvasPointerState = { x: -1, y: -1, active: false };
  private bindings: ControlBindings;
  private rebindCapture: ((code: string) => void) | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private handlers: InputControllerHandlers | null = null;
  private lastPrimaryTapTime = 0;
  private lastPrimaryTapX = 0;
  private lastPrimaryTapY = 0;

  constructor(state: InputState, initialBindings: ControlBindings = DEFAULT_CONTROL_BINDINGS) {
    this.state = state;
    this.bindings = { ...initialBindings };
  }

  setBindings(bindings: ControlBindings): void {
    this.bindings = { ...bindings };
    this.clearKeyboardHoldState();
  }

  setRebindCapture(callback: ((code: string) => void) | null): void {
    this.rebindCapture = callback;
    if (callback) {
      this.clearKeyboardHoldState();
    }
  }

  attach(canvas: HTMLCanvasElement, handlers: InputControllerHandlers): void {
    this.detach();
    this.canvas = canvas;
    this.handlers = handlers;

    canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    canvas.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    canvas.addEventListener('pointerup', this.handlePointerEnd, { passive: false });
    canvas.addEventListener('pointercancel', this.handlePointerEnd, { passive: false });
    canvas.addEventListener('pointerleave', this.handlePointerLeave);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.focus({ preventScroll: true });

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  detach(): void {
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
      this.canvas.removeEventListener('pointermove', this.handlePointerMove);
      this.canvas.removeEventListener('pointerup', this.handlePointerEnd);
      this.canvas.removeEventListener('pointercancel', this.handlePointerEnd);
      this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
      this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
      this.canvas = null;
    }

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
  }

  getPointerState(): CanvasPointerState {
    return this.pointer;
  }

  triggerWaveAction(): void {
    this.state.wavePulseRequested = true;
  }

  triggerForcePodToggle(): void {
    this.state.podToggleRequested = true;
  }

  triggerBarrelRoll(): void {
    this.state.barrelRollRequested = true;
  }

  consumePointerDelta(): { dx: number; dy: number } {
    const dx = this.state.accumulatedDeltaX;
    const dy = this.state.accumulatedDeltaY;
    this.state.accumulatedDeltaX = 0;
    this.state.accumulatedDeltaY = 0;
    return { dx, dy };
  }

  resetTransientActions(): void {
    this.state.pointerActive = false;
    this.state.pointerId = null;
    this.state.fireHeld = false;
    this.state.accumulatedDeltaX = 0;
    this.state.accumulatedDeltaY = 0;
    this.state.wavePulseRequested = false;
    this.state.podToggleRequested = false;
    this.state.barrelRollRequested = false;
    this.lastPrimaryTapTime = 0;
  }

  private clearKeyboardHoldState(): void {
    this.state.keyUp = false;
    this.state.keyDown = false;
    this.state.keyLeft = false;
    this.state.keyRight = false;
    this.state.fireHeld = false;
    this.state.chargeHeld = false;
  }

  private getLiveScale(): { scaleX: number; scaleY: number; rect: DOMRect } | null {
    if (!this.canvas || !this.handlers) {
      return null;
    }

    const rect = this.canvas.getBoundingClientRect();
    const hasValidDimensions = rect.width > 0 && rect.height > 0;
    if (!hasValidDimensions) {
      return null;
    }

    const bounds = this.handlers.getLogicalBounds();
    return {
      scaleX: bounds.width / rect.width,
      scaleY: bounds.height / rect.height,
      rect,
    };
  }

  private toLogicalPoint(clientX: number, clientY: number): { x: number; y: number } {
    const live = this.getLiveScale();
    if (!live) {
      return { x: -1, y: -1 };
    }

    return {
      x: (clientX - live.rect.left) * live.scaleX,
      y: (clientY - live.rect.top) * live.scaleY,
    };
  }

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.canvas?.focus({ preventScroll: true });

    const logicalPoint = this.toLogicalPoint(event.clientX, event.clientY);
    this.pointer.x = logicalPoint.x;
    this.pointer.y = logicalPoint.y;
    this.pointer.active = true;

    const isRightClick = event.button === 2;
    if (isRightClick) {
      this.state.wavePulseRequested = true;
      return;
    }

    const consumedByUi = this.handlers
      ? this.handlers.onUiPointerDown(logicalPoint.x, logicalPoint.y)
      : false;
    if (consumedByUi) {
      return;
    }

    const isSecondaryTouch = this.state.pointerActive && this.state.pointerId !== event.pointerId;
    if (isSecondaryTouch) {
      this.state.wavePulseRequested = true;
      return;
    }

    const now = performance.now();
    const tapInterval = now - this.lastPrimaryTapTime;
    const tapDistance = Math.hypot(
      logicalPoint.x - this.lastPrimaryTapX,
      logicalPoint.y - this.lastPrimaryTapY
    );
    const isDoubleClick =
      this.lastPrimaryTapTime > 0 &&
      tapInterval <= DOUBLE_TAP_WINDOW_MS &&
      tapDistance <= DOUBLE_TAP_MAX_DISTANCE;

    if (isDoubleClick) {
      this.state.barrelRollRequested = true;
      this.lastPrimaryTapTime = 0;
    } else {
      this.lastPrimaryTapTime = now;
      this.lastPrimaryTapX = logicalPoint.x;
      this.lastPrimaryTapY = logicalPoint.y;
    }

    this.state.pointerActive = true;
    this.state.pointerId = event.pointerId;
    this.state.lastPointerX = event.clientX;
    this.state.lastPointerY = event.clientY;
    this.state.fireHeld = true;

    if (this.canvas && this.canvas.setPointerCapture) {
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch {
        return;
      }
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const logicalPoint = this.toLogicalPoint(event.clientX, event.clientY);
    this.pointer.x = logicalPoint.x;
    this.pointer.y = logicalPoint.y;

    const isTrackedPointer = this.state.pointerActive && this.state.pointerId === event.pointerId;
    if (!isTrackedPointer) {
      return;
    }

    event.preventDefault();

    const live = this.getLiveScale();
    if (!live) {
      return;
    }

    const coalescedEvents =
      typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : null;
    const samples = coalescedEvents && coalescedEvents.length > 0 ? coalescedEvents : [event];
    const isTouchInput = event.pointerType === 'touch';
    const sensitivity = isTouchInput ? TOUCH_SENSITIVITY : 1;

    for (let index = 0; index < samples.length; index++) {
      const sample = samples[index];
      const deltaClientX = sample.clientX - this.state.lastPointerX;
      const deltaClientY = sample.clientY - this.state.lastPointerY;

      this.state.accumulatedDeltaX += deltaClientX * live.scaleX * sensitivity;
      this.state.accumulatedDeltaY += deltaClientY * live.scaleY * sensitivity;
      this.state.lastPointerX = sample.clientX;
      this.state.lastPointerY = sample.clientY;
    }
  };

  private readonly handlePointerEnd = (event: PointerEvent): void => {
    this.pointer.active = false;
    const isTrackedPointer = this.state.pointerId === event.pointerId;
    if (!isTrackedPointer) {
      return;
    }

    this.state.pointerActive = false;
    this.state.pointerId = null;
    this.state.fireHeld = false;
  };

  private readonly handlePointerLeave = (): void => {
    this.pointer.x = -1;
    this.pointer.y = -1;
    this.pointer.active = false;
  };

  private resolveEffectiveCode(event: KeyboardEvent): string {
    if (event.code && event.code !== 'Unidentified') {
      return normalizeBindingCode(event.code);
    }
    const lower = event.key.toLowerCase();
    if (lower.length === 1 && lower >= 'a' && lower <= 'z') {
      return `Key${lower.toUpperCase()}`;
    }
    if (lower === ' ') {
      return 'Space';
    }
    if (lower === 'shift') {
      return 'ShiftLeft';
    }
    return event.code;
  }

  private matchesFallbackArrow(code: string, arrowCode: string): boolean {
    return code === arrowCode && !isCodeBoundToAnyAction(arrowCode, this.bindings);
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const code = this.resolveEffectiveCode(event);
    if (!code || code === 'Unidentified') {
      return;
    }

    if (this.rebindCapture) {
      event.preventDefault();
      const capture = this.rebindCapture;
      this.rebindCapture = null;
      capture(code);
      return;
    }

    const isUp =
      isCodeMatchingBinding(code, this.bindings.moveUp) ||
      this.matchesFallbackArrow(code, 'ArrowUp');
    const isDown =
      isCodeMatchingBinding(code, this.bindings.moveDown) ||
      this.matchesFallbackArrow(code, 'ArrowDown');
    const isLeft =
      isCodeMatchingBinding(code, this.bindings.moveLeft) ||
      this.matchesFallbackArrow(code, 'ArrowLeft');
    const isRight =
      isCodeMatchingBinding(code, this.bindings.moveRight) ||
      this.matchesFallbackArrow(code, 'ArrowRight');
    const isFire = isCodeMatchingBinding(code, this.bindings.fire);
    const isWave = isCodeMatchingBinding(code, this.bindings.wave);
    const isRoll = isCodeMatchingBinding(code, this.bindings.barrelRoll);
    const isPod = isCodeMatchingBinding(code, this.bindings.forcePod);
    const isPause =
      isCodeMatchingBinding(code, this.bindings.pause) ||
      (code === 'Escape' && !isCodeBoundToAnyAction('Escape', this.bindings));

    if (isUp) {
      this.state.keyUp = true;
      event.preventDefault();
    } else if (isDown) {
      this.state.keyDown = true;
      event.preventDefault();
    } else if (isLeft) {
      this.state.keyLeft = true;
      event.preventDefault();
    } else if (isRight) {
      this.state.keyRight = true;
      event.preventDefault();
    } else if (isFire) {
      this.state.fireHeld = true;
      event.preventDefault();
    } else if (isWave) {
      this.state.chargeHeld = true;
      this.state.wavePulseRequested = true;
      event.preventDefault();
    } else if (isRoll) {
      this.state.barrelRollRequested = true;
      event.preventDefault();
    } else if (isPod) {
      this.state.podToggleRequested = true;
      event.preventDefault();
    } else if (isPause) {
      event.preventDefault();
      if (this.handlers) {
        this.handlers.onPauseRequested();
      }
    } else if (code === 'Enter') {
      if (this.handlers) {
        this.handlers.onConfirmRequested();
      }
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    const code = this.resolveEffectiveCode(event);
    if (!code) {
      return;
    }

    if (
      isCodeMatchingBinding(code, this.bindings.moveUp) ||
      this.matchesFallbackArrow(code, 'ArrowUp')
    ) {
      this.state.keyUp = false;
    } else if (
      isCodeMatchingBinding(code, this.bindings.moveDown) ||
      this.matchesFallbackArrow(code, 'ArrowDown')
    ) {
      this.state.keyDown = false;
    } else if (
      isCodeMatchingBinding(code, this.bindings.moveLeft) ||
      this.matchesFallbackArrow(code, 'ArrowLeft')
    ) {
      this.state.keyLeft = false;
    } else if (
      isCodeMatchingBinding(code, this.bindings.moveRight) ||
      this.matchesFallbackArrow(code, 'ArrowRight')
    ) {
      this.state.keyRight = false;
    } else if (isCodeMatchingBinding(code, this.bindings.fire)) {
      this.state.fireHeld = false;
    } else if (isCodeMatchingBinding(code, this.bindings.wave)) {
      this.state.chargeHeld = false;
    }
  };

  private readonly handleWindowBlur = (): void => {
    this.state.pointerActive = false;
    this.state.pointerId = null;
    this.clearKeyboardHoldState();
  };
}
