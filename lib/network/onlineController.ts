import { SHIP_SEQUENCE } from '../engine/constants';
import type { ShootEmUpSimulation } from '../engine/gameEngine';
import type { ParticleSystem } from '../engine/particleSystem';
import type { RenderSceneState } from '../engine/renderer';
import type { Bounds, StarEntity } from '../engine/types';
import type { CanvasButtonHitbox, CanvasPointerState } from '../engine/ui/types';
import { GuestOnlineSession } from './guestSession';
import { HostOnlineSession } from './hostSession';
import {
  buildInviteUrl,
  createOnlineRoom,
  getPlayApiUrl,
  listPublicOnlineRooms,
  lookupOnlineRoom,
  matchPublicOnlineRoom,
  normalizeRoomCode,
} from './playApi';
import type { OnlineUiState, RoomCard, RoomVisibility } from './types';

type UiListener = (state: OnlineUiState) => void;

export class OnlineRoomController {
  private hostSession: HostOnlineSession | null = null;
  private guestSession: GuestOnlineSession | null = null;
  private listeners = new Set<UiListener>();
  private state: OnlineUiState;

  constructor(private readonly simulation: ShootEmUpSimulation) {
    this.state = {
      role: 'offline',
      roomCode: null,
      visibility: 'private',
      inviteUrl: null,
      roster: [],
      statusMessage: 'Solo offline',
      error: null,
      canHostCurrentRun: false,
      gamePhase: simulation.getPhase(),
    };
  }

  getState(): OnlineUiState {
    return this.state;
  }

  subscribe(listener: UiListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  syncSimulationMeta(): void {
    const phase = this.simulation.getPhase();
    const canHost = this.state.role === 'offline' && this.simulation.isHostableRun();
    const changed = phase !== this.state.gamePhase || canHost !== this.state.canHostCurrentRun;
    if (!changed) return;
    this.patchState({ gamePhase: phase, canHostCurrentRun: canHost });
  }

  tick(dt: number): void {
    this.syncSimulationMeta();
    if (this.hostSession) {
      this.hostSession.tick(dt);
      return;
    }
    if (this.guestSession) {
      const localInput = this.simulation.readLocalWingmanInput();
      this.guestSession.tick(dt, localInput);
    }
  }

  isGuestActive(): boolean {
    return this.guestSession !== null && this.guestSession.hasSnapshot();
  }

  buildGuestRenderScene(
    bounds: Bounds,
    particleSystem: ParticleSystem,
    stars: StarEntity[],
    pointer: CanvasPointerState,
    hitboxes: CanvasButtonHitbox[]
  ): RenderSceneState | null {
    if (!this.guestSession) return null;
    return this.guestSession.buildRenderScene(bounds, particleSystem, stars, pointer, hitboxes);
  }

  async hostRoom(
    visibility: RoomVisibility,
    callsign: string,
    preserveCurrentRun = false
  ): Promise<boolean> {
    this.disconnect();
    this.patchState({
      role: 'hosting',
      visibility,
      statusMessage: 'Opening online squadron...',
      error: null,
    });

    const created = await createOnlineRoom(visibility, callsign);
    if (!created.ok) {
      this.patchState({ role: 'offline', statusMessage: 'Solo offline', error: created.error });
      return false;
    }

    this.attachHostSession(created.room.code, created.room.hostKey, visibility, callsign, preserveCurrentRun);
    return true;
  }

  async quickMatch(callsign: string): Promise<boolean> {
    this.disconnect();
    this.patchState({
      role: 'joining',
      visibility: 'public',
      statusMessage: 'Searching open squadrons...',
      error: null,
    });

    const shipIndex = Math.max(0, SHIP_SEQUENCE.indexOf(this.simulation.getSelectedShipId()));
    const result = await matchPublicOnlineRoom(shipIndex);
    if (!result.ok) {
      this.patchState({ role: 'offline', statusMessage: 'Solo offline', error: result.error });
      return false;
    }
    if (result.match.kind === 'busy') {
      this.patchState({
        role: 'offline',
        statusMessage: 'Solo offline',
        error: 'Online lobby is busy. Try again shortly.',
      });
      return false;
    }
    if (result.match.kind === 'host') {
      this.attachHostSession(result.match.code, result.match.hostKey, 'public', callsign, false);
      return true;
    }

    return this.connectAsGuest(result.match.code, 'public', callsign);
  }

  async joinByCode(rawCode: string, callsign: string): Promise<boolean> {
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      this.patchState({ error: 'Enter a valid 6-character room code.' });
      return false;
    }

    this.disconnect();
    this.patchState({
      role: 'joining',
      roomCode: code,
      statusMessage: `Looking up squadron ${code}...`,
      error: null,
    });

    const found = await lookupOnlineRoom(code);
    if (!found.ok) {
      this.patchState({
        role: 'offline',
        roomCode: null,
        statusMessage: 'Solo offline',
        error: found.error,
      });
      return false;
    }

    return this.connectAsGuest(code, found.card.visibility, callsign);
  }

  async fetchPublicRooms(): Promise<RoomCard[]> {
    return listPublicOnlineRooms();
  }

  launchHostedMission(): void {
    if (this.state.role !== 'host') return;
    const phase = this.simulation.getPhase();
    if (phase === 'PAUSED') {
      this.simulation.resumeGame();
      return;
    }
    if (phase === 'TITLE_MENU' || phase === 'GAME_OVER') {
      this.simulation.startNewGame();
    }
  }

  disconnect(): void {
    if (this.hostSession) {
      this.hostSession.close('Host disconnected');
      this.hostSession = null;
    }
    if (this.guestSession) {
      this.guestSession.close();
      this.guestSession = null;
    }
    this.patchState({
      role: 'offline',
      roomCode: null,
      inviteUrl: null,
      roster: [],
      statusMessage: 'Solo offline',
      error: null,
      canHostCurrentRun: this.simulation.isHostableRun(),
    });
  }

  private attachHostSession(
    code: string,
    hostKey: string,
    visibility: RoomVisibility,
    callsign: string,
    preserveCurrentRun: boolean
  ): void {
    const cleanName = callsign.trim().toUpperCase().slice(0, 12) || 'P1';
    if (!preserveCurrentRun && this.simulation.getPhase() === 'TITLE_MENU') {
      this.simulation.startNewGame();
      this.simulation.pauseGame();
    }

    const session = new HostOnlineSession(
      getPlayApiUrl(),
      code,
      hostKey,
      cleanName,
      this.simulation,
      {
        onReady: (roomCode) => {
          this.patchState({
            role: 'host',
            roomCode,
            visibility,
            inviteUrl: buildInviteUrl(roomCode),
            statusMessage: `Hosting ${visibility} room ${roomCode}`,
            error: null,
          });
        },
        onRosterChange: (roster) => {
          this.patchState({ roster });
        },
        onClosed: (reason) => {
          this.hostSession = null;
          this.patchState({
            role: 'offline',
            roomCode: null,
            inviteUrl: null,
            roster: [],
            statusMessage: 'Solo offline',
            error: reason,
          });
        },
      }
    );

    this.hostSession = session;
    session.start();
  }

  private connectAsGuest(code: string, visibility: RoomVisibility, callsign: string): boolean {
    const cleanName = callsign.trim().toUpperCase().slice(0, 12) || 'WINGMAN';
    const session = new GuestOnlineSession(
      getPlayApiUrl(),
      code,
      cleanName,
      this.simulation.getSelectedShipId(),
      {
        onWelcome: (_peerId, slot, roster) => {
          this.patchState({
            role: 'guest',
            roomCode: code,
            visibility,
            inviteUrl: buildInviteUrl(code),
            roster,
            statusMessage: `Connected as P${slot + 1} in ${code}`,
            error: null,
          });
        },
        onRosterChange: (roster) => {
          this.patchState({ roster });
        },
        onClosed: (reason) => {
          this.guestSession = null;
          this.patchState({
            role: 'offline',
            roomCode: null,
            inviteUrl: null,
            roster: [],
            statusMessage: 'Solo offline',
            error: reason,
          });
        },
      }
    );

    this.guestSession = session;
    session.start();
    return true;
  }

  private patchState(partial: Partial<OnlineUiState>): void {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
