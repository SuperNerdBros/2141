import type { CoopRosterEntry, WingmanInput, WingmanRenderState } from '../engine/coopWingmen';
import type {
  BossEntity,
  EnemyEntity,
  ExplosionEntity,
  GamePhase,
  HudSnapshot,
  PlayerState,
  PowerUpEntity,
  ProjectileEntity,
  ShipId,
  StageOrientation,
} from '../engine/types';

export const PLAY_API_DEFAULT = 'https://play-api.forthexp.com';
export const GAME_ID = '2141' as const;
export const GAME_STYLE = 'arcade' as const;
export const GAME_DIFFICULTY = 'normal' as const;
export const PROTOCOL_VERSION = 1;
export const GAME_CHANNEL = 'game';

export type RoomVisibility = 'public' | 'private';
export type RoomPhase = 'muster' | 'playing' | 'over';
export type HostDevice = 'desktop' | 'phone';

export interface RoomCard {
  readonly code: string;
  readonly game?: string;
  readonly protocol: number;
  readonly style: string;
  readonly difficulty: string;
  readonly visibility: RoomVisibility;
  readonly level: number;
  readonly seats: number;
  readonly maxSeats: number;
  readonly taken: number;
  readonly phase: RoomPhase;
  readonly locked: boolean;
  readonly hostLabel?: string;
}

export interface CreateRoomResult {
  readonly code: string;
  readonly hostKey: string;
}

export type MatchResult =
  | { readonly kind: 'join'; readonly code: string; readonly card: RoomCard }
  | { readonly kind: 'host'; readonly code: string; readonly hostKey: string }
  | { readonly kind: 'busy' };

export interface IceServer {
  readonly urls: string | readonly string[];
  readonly username?: string;
  readonly credential?: string;
}

export interface IceCandidateInit {
  readonly candidate: string;
  readonly sdpMid?: string | null;
  readonly sdpMLineIndex?: number | null;
}

export interface RoomReport {
  readonly seats: number;
  readonly taken: number;
  readonly level: number;
  readonly highest: number;
  readonly phase: RoomPhase;
  readonly locked: boolean;
}

export type HostSignal =
  | { readonly type: 'auth'; readonly hostKey: string }
  | { readonly type: 'answer'; readonly peerId: string; readonly sdp: string }
  | { readonly type: 'ice'; readonly peerId: string; readonly ice: IceCandidateInit }
  | { readonly type: 'report'; readonly report: RoomReport }
  | { readonly type: 'end'; readonly reason?: string };

export type GuestSignal =
  | { readonly type: 'offer'; readonly sdp: string }
  | { readonly type: 'ice'; readonly ice: IceCandidateInit };

export type ToHostSignal =
  | { readonly type: 'ready'; readonly iceServers: readonly IceServer[]; readonly relayOnly: boolean }
  | { readonly type: 'offer'; readonly peerId: string; readonly sdp: string }
  | { readonly type: 'ice'; readonly peerId: string; readonly ice: IceCandidateInit }
  | { readonly type: 'peer-left'; readonly peerId: string };

export type ToGuestSignal =
  | { readonly type: 'admitted'; readonly peerId: string; readonly iceServers: readonly IceServer[]; readonly relayOnly: boolean }
  | { readonly type: 'answer'; readonly sdp: string }
  | { readonly type: 'ice'; readonly ice: IceCandidateInit }
  | { readonly type: 'peer-left' };

export interface CoopSnapshotPacket {
  readonly type: 'snapshot';
  readonly seq: number;
  readonly phase: GamePhase;
  readonly stageNumber: number;
  readonly stageSeed: number;
  readonly orientation: StageOrientation;
  readonly scrollDistance: number;
  readonly elapsedTime: number;
  readonly screenShake: number;
  readonly stageBannerTimer: number;
  readonly bossWarningTimer: number;
  readonly boundsWidth: number;
  readonly boundsHeight: number;
  readonly hud: HudSnapshot;
  readonly player: PlayerState;
  readonly wingmen: readonly WingmanRenderState[];
  readonly enemies: readonly EnemyEntity[];
  readonly boss: BossEntity;
  readonly projectiles: readonly ProjectileEntity[];
  readonly powerUps: readonly PowerUpEntity[];
  readonly explosions: readonly ExplosionEntity[];
  readonly roster: readonly CoopRosterEntry[];
}

export type ToHostPacket =
  | { readonly type: 'join'; readonly callsign: string; readonly shipId: ShipId }
  | { readonly type: 'input'; readonly input: WingmanInput };

export type ToGuestPacket =
  | { readonly type: 'welcome'; readonly peerId: string; readonly slot: number; readonly roomCode: string; readonly roster: readonly CoopRosterEntry[] }
  | CoopSnapshotPacket
  | { readonly type: 'closed'; readonly reason: string };

export type OnlineRole = 'offline' | 'hosting' | 'joining' | 'host' | 'guest';

export interface OnlineUiState {
  readonly role: OnlineRole;
  readonly roomCode: string | null;
  readonly visibility: RoomVisibility;
  readonly inviteUrl: string | null;
  readonly roster: readonly CoopRosterEntry[];
  readonly statusMessage: string;
  readonly error: string | null;
  readonly canHostCurrentRun: boolean;
  readonly gamePhase: GamePhase;
}
