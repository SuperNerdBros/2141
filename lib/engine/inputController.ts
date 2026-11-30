import { TOUCH_SENSITIVITY } from './constants';
import type { Bounds, InputState } from './types';
import type { CanvasPointerState } from './ui/types';

export interface InputControllerHandlers {
  getLogicalBounds: () => Bounds;
  onPauseRequested: () => void;
  onConfirmRequested: () => void;
  onUiPointerDown: (logicalX: number, logicalY: number) => boolean;
}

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
  };
}

export class InputController {
  private readonly state: InputState;
  private readonly pointer: CanvasPointerState = { x: -1, y: -1, active: false };
  private canvas: HTMLCanvasElement | null = null;
  private handlers: InputControllerHandlers | null = null;

  constructor(state: InputState) {
    this.state = state;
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

  private readonly handlePointerDown = (event: PointerEvent): void => {
    event.preventDefault();

    const logicalPoint = this.toLogicalPoint(event.clientX, event.clientY);
    this.pointer.x = logicalPoint.x;
    this.pointer.y = logicalPoint.y;
    this.pointer.active = true;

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

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const keyCode = event.code;

    if (keyCode === 'ArrowUp' || keyCode === 'KeyW') {
      this.state.keyUp = true;
      event.preventDefault();
    } else if (keyCode === 'ArrowDown' || keyCode === 'KeyS') {
      this.state.keyDown = true;
      event.preventDefault();
    } else if (keyCode === 'ArrowLeft' || keyCode === 'KeyA') {
      this.state.keyLeft = true;
      event.preventDefault();
    } else if (keyCode === 'ArrowRight' || keyCode === 'KeyD') {
      this.state.keyRight = true;
      event.preventDefault();
    } else if (keyCode === 'Space' || keyCode === 'KeyZ') {
      this.state.fireHeld = true;
      event.preventDefault();
    } else if (keyCode === 'ShiftLeft' || keyCode === 'ShiftRight' || keyCode === 'KeyX') {
      this.state.chargeHeld = true;
      this.state.wavePulseRequested = true;
      event.preventDefault();
    } else if (keyCode === 'KeyC' || keyCode === 'KeyE') {
      this.state.podToggleRequested = true;
    } else if (keyCode === 'Enter') {
      if (this.handlers) {
        this.handlers.onConfirmRequested();
      }
    } else if (keyCode === 'Escape' || keyCode === 'KeyP') {
      if (this.handlers) {
        this.handlers.onPauseRequested();
      }
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    const keyCode = event.code;

    if (keyCode === 'ArrowUp' || keyCode === 'KeyW') {
      this.state.keyUp = false;
    } else if (keyCode === 'ArrowDown' || keyCode === 'KeyS') {
      this.state.keyDown = false;
    } else if (keyCode === 'ArrowLeft' || keyCode === 'KeyA') {
      this.state.keyLeft = false;
    } else if (keyCode === 'ArrowRight' || keyCode === 'KeyD') {
      this.state.keyRight = false;
    } else if (keyCode === 'Space' || keyCode === 'KeyZ') {
      this.state.fireHeld = false;
    } else if (keyCode === 'ShiftLeft' || keyCode === 'ShiftRight' || keyCode === 'KeyX') {
      this.state.chargeHeld = false;
    }
  };

  private readonly handleWindowBlur = (): void => {
    this.state.pointerActive = false;
    this.state.pointerId = null;
    this.state.keyUp = false;
    this.state.keyDown = false;
    this.state.keyLeft = false;
    this.state.keyRight = false;
    this.state.fireHeld = false;
    this.state.chargeHeld = false;
  };
}
