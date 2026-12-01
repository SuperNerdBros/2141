import type { ControlActionId, ControlPresetId } from '../controlBindings';
import type { StageOrientation } from '../types';

export interface CanvasRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CanvasUiAction =
  | { type: 'start-game' }
  | { type: 'start-daily' }
  | { type: 'start-tutorial' }
  | { type: 'tutorial-next-step' }
  | { type: 'select-orientation'; orientation: StageOrientation }
  | { type: 'cycle-ship'; direction: -1 | 1 }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'restart' }
  | { type: 'main-menu' }
  | { type: 'next-stage' }
  | { type: 'dismiss-unlock' }
  | { type: 'toggle-mute' }
  | { type: 'fire-wave' }
  | { type: 'toggle-pod' }
  | { type: 'open-settings' }
  | { type: 'open-online' }
  | { type: 'close-settings' }
  | { type: 'start-rebind'; controlAction: ControlActionId }
  | { type: 'apply-preset'; preset: ControlPresetId }
  | { type: 'reset-controls' };

export interface CanvasButtonHitbox {
  id: string;
  rect: CanvasRect;
  action: CanvasUiAction;
  disabled?: boolean;
}

export interface CanvasPointerState {
  x: number;
  y: number;
  active: boolean;
}
