import {
  GAME_DIFFICULTY,
  GAME_ID,
  GAME_STYLE,
  PLAY_API_DEFAULT,
  PROTOCOL_VERSION,
  type CreateRoomResult,
  type HostDevice,
  type MatchResult,
  type RoomCard,
  type RoomVisibility,
} from './types';

const API_TIMEOUT_MS = 8_000;
/** Matches the play server's codes: 5 letters from BCDFGHJKMNPRTVWX (no vowels or look-alikes). */
export const ROOM_CODE_LENGTH = 5;
const CODE_PATTERN = /^[BCDFGHJKMNPRTVWX]{5}$/;

export function getPlayApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_PLAY_API?.trim();
  const base = configured && configured.length > 0 ? configured : PLAY_API_DEFAULT;
  return base.replace(/\/+$/, '');
}

export function normalizeRoomCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_PATTERN.test(cleaned) ? cleaned : null;
}

export function socketUrl(api: string, path: string): string {
  const url = new URL(path, `${api}/`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

export function detectHostDevice(): HostDevice {
  const hasWindow = typeof window !== 'undefined';
  if (!hasWindow) return 'desktop';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse && Math.min(window.innerWidth, window.innerHeight) < 768 ? 'phone' : 'desktop';
}

export function buildInviteUrl(code: string): string {
  const hasWindow = typeof window !== 'undefined';
  if (!hasWindow) return `https://2141.forthexp.com/?room=${code}`;
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  url.hash = '';
  return url.toString();
}

async function fetchJson(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const data: unknown = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function createOnlineRoom(
  visibility: RoomVisibility,
  callsign?: string,
  api: string = getPlayApiUrl()
): Promise<{ ok: true; room: CreateRoomResult } | { ok: false; error: string }> {
  const body: Record<string, unknown> = {
    game: GAME_ID,
    protocol: PROTOCOL_VERSION,
    style: GAME_STYLE,
    difficulty: GAME_DIFFICULTY,
    visibility,
    device: detectHostDevice(),
  };
  if (visibility === 'private' && callsign?.trim()) {
    body.label = callsign.trim().slice(0, 16);
  }

  const res = await fetchJson(`${api}/v1/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 0) return { ok: false, error: 'Could not reach the online play server.' };
  if (res.status === 429) return { ok: false, error: 'Too many rooms created. Wait a moment and try again.' };
  if (res.status === 503) return { ok: false, error: 'The online server is busy. Try again shortly.' };
  if (!res.ok) return { ok: false, error: 'Could not create online room.' };

  const raw = res.data as Partial<CreateRoomResult> | null;
  if (!raw || typeof raw.code !== 'string' || typeof raw.hostKey !== 'string') {
    return { ok: false, error: 'Unexpected response from play server.' };
  }
  return { ok: true, room: { code: raw.code, hostKey: raw.hostKey } };
}

export async function lookupOnlineRoom(
  code: string,
  api: string = getPlayApiUrl()
): Promise<{ ok: true; card: RoomCard } | { ok: false; error: string }> {
  const res = await fetchJson(`${api}/v1/rooms/${encodeURIComponent(code)}`);
  if (res.status === 0) return { ok: false, error: 'Could not reach the online play server.' };
  if (res.status === 404) return { ok: false, error: 'No room with that code.' };
  if (res.status === 410) return { ok: false, error: 'That game has already ended.' };
  if (res.status === 429) return { ok: false, error: 'Too many lookups. Try again in a moment.' };
  if (!res.ok || !res.data) return { ok: false, error: 'Could not look up that room.' };
  return { ok: true, card: res.data as RoomCard };
}

export async function listPublicOnlineRooms(api: string = getPlayApiUrl()): Promise<RoomCard[]> {
  const params = new URLSearchParams({
    game: GAME_ID,
    style: GAME_STYLE,
    protocol: String(PROTOCOL_VERSION),
  });
  const res = await fetchJson(`${api}/v1/rooms?${params.toString()}`);
  if (!res.ok || !Array.isArray(res.data)) return [];
  return res.data as RoomCard[];
}

export async function matchPublicOnlineRoom(
  shipIndex: number,
  avoid: readonly string[] = [],
  api: string = getPlayApiUrl()
): Promise<{ ok: true; match: MatchResult } | { ok: false; error: string }> {
  const res = await fetchJson(`${api}/v1/match`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      game: GAME_ID,
      protocol: PROTOCOL_VERSION,
      style: GAME_STYLE,
      difficulty: GAME_DIFFICULTY,
      character: Math.max(0, Math.min(3, shipIndex)),
      device: detectHostDevice(),
      ...(avoid.length > 0 ? { avoid } : {}),
    }),
  });
  if (res.status === 0) return { ok: false, error: 'Could not reach the online play server.' };
  if (!res.ok || !res.data) return { ok: false, error: 'Matchmaking unavailable right now.' };
  return { ok: true, match: res.data as MatchResult };
}
