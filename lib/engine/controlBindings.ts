export type ControlActionId =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'fire'
  | 'wave'
  | 'barrelRoll'
  | 'forcePod'
  | 'pause';

export type ControlPresetId = 'wasd' | 'arrows';

export type ControlBindings = Record<ControlActionId, string>;

export interface ControlActionSpec {
  id: ControlActionId;
  label: string;
}

export const CONTROL_BINDINGS_STORAGE_KEY = 'game_2141_control_bindings';

export const CONTROL_ACTION_SPECS: ControlActionSpec[] = [
  { id: 'moveUp', label: 'Move Up' },
  { id: 'moveDown', label: 'Move Down' },
  { id: 'moveLeft', label: 'Move Left' },
  { id: 'moveRight', label: 'Move Right' },
  { id: 'fire', label: 'Fire (Hold)' },
  { id: 'wave', label: 'Wave Cannon' },
  { id: 'barrelRoll', label: 'Barrel Roll' },
  { id: 'forcePod', label: 'Force Pod' },
  { id: 'pause', label: 'Pause' },
];

export const WASD_CONTROL_PRESET: ControlBindings = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  fire: 'KeyJ',
  wave: 'Space',
  barrelRoll: 'ShiftLeft',
  forcePod: 'KeyC',
  pause: 'Escape',
};

export const ARROWS_CONTROL_PRESET: ControlBindings = {
  moveUp: 'ArrowUp',
  moveDown: 'ArrowDown',
  moveLeft: 'ArrowLeft',
  moveRight: 'ArrowRight',
  fire: 'KeyZ',
  wave: 'KeyX',
  barrelRoll: 'ShiftLeft',
  forcePod: 'KeyC',
  pause: 'Escape',
};

export const DEFAULT_CONTROL_BINDINGS: ControlBindings = { ...WASD_CONTROL_PRESET };

export function normalizeBindingCode(code: string): string {
  if (code === 'ShiftRight') {
    return 'ShiftLeft';
  }
  if (code === 'ControlRight') {
    return 'ControlLeft';
  }
  if (code === 'AltRight') {
    return 'AltLeft';
  }
  return code;
}

export function isCodeMatchingBinding(eventCode: string, boundCode: string): boolean {
  return normalizeBindingCode(eventCode) === normalizeBindingCode(boundCode);
}

export function isCodeBoundToAnyAction(eventCode: string, bindings: ControlBindings): boolean {
  const normalized = normalizeBindingCode(eventCode);
  for (let index = 0; index < CONTROL_ACTION_SPECS.length; index++) {
    const actionId = CONTROL_ACTION_SPECS[index].id;
    if (normalizeBindingCode(bindings[actionId]) === normalized) {
      return true;
    }
  }
  return false;
}

export function applyControlRebind(
  current: ControlBindings,
  targetAction: ControlActionId,
  rawCode: string
): ControlBindings {
  const nextCode = normalizeBindingCode(rawCode);
  const updated: ControlBindings = { ...current };
  const previousCode = current[targetAction];

  for (let index = 0; index < CONTROL_ACTION_SPECS.length; index++) {
    const otherId = CONTROL_ACTION_SPECS[index].id;
    if (otherId !== targetAction && normalizeBindingCode(updated[otherId]) === nextCode) {
      updated[otherId] = previousCode;
    }
  }

  updated[targetAction] = nextCode;
  return updated;
}

export function formatKeyCodeLabel(code: string): string {
  const normalized = normalizeBindingCode(code);
  if (normalized.startsWith('Key') && normalized.length === 4) {
    return normalized.slice(3).toUpperCase();
  }
  if (normalized.startsWith('Digit') && normalized.length === 6) {
    return normalized.slice(5);
  }
  if (normalized === 'Space') {
    return 'SPACE';
  }
  if (normalized === 'ShiftLeft') {
    return 'SHIFT';
  }
  if (normalized === 'ControlLeft') {
    return 'CTRL';
  }
  if (normalized === 'AltLeft') {
    return 'ALT';
  }
  if (normalized === 'Escape') {
    return 'ESC';
  }
  if (normalized === 'Enter') {
    return 'ENTER';
  }
  if (normalized === 'Tab') {
    return 'TAB';
  }
  if (normalized === 'Backspace') {
    return 'BKSP';
  }
  if (normalized === 'ArrowUp') {
    return 'UP ↑';
  }
  if (normalized === 'ArrowDown') {
    return 'DOWN ↓';
  }
  if (normalized === 'ArrowLeft') {
    return 'LEFT ←';
  }
  if (normalized === 'ArrowRight') {
    return 'RIGHT →';
  }
  if (normalized === 'Slash') {
    return '/';
  }
  if (normalized === 'Period') {
    return '.';
  }
  if (normalized === 'Comma') {
    return ',';
  }
  if (normalized === 'Semicolon') {
    return ';';
  }
  if (normalized === 'BracketLeft') {
    return '[';
  }
  if (normalized === 'BracketRight') {
    return ']';
  }
  return normalized.toUpperCase().slice(0, 7);
}

export function readStoredControlBindings(): ControlBindings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CONTROL_BINDINGS };
  }

  try {
    const raw = window.localStorage.getItem(CONTROL_BINDINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_CONTROL_BINDINGS };
    }
    const parsed = JSON.parse(raw) as Partial<Record<ControlActionId, unknown>>;
    const resolved: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS };
    for (let index = 0; index < CONTROL_ACTION_SPECS.length; index++) {
      const actionId = CONTROL_ACTION_SPECS[index].id;
      const value = parsed[actionId];
      if (typeof value === 'string' && value.trim().length > 0) {
        resolved[actionId] = normalizeBindingCode(value);
      }
    }
    return resolved;
  } catch {
    return { ...DEFAULT_CONTROL_BINDINGS };
  }
}

export function writeStoredControlBindings(bindings: ControlBindings): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(CONTROL_BINDINGS_STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    return;
  }
}
