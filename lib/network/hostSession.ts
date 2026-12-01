import { SHIP_SEQUENCE } from '../engine/constants';
import type { ShootEmUpSimulation } from '../engine/gameEngine';
import { MAX_COOP_PLAYERS, type CoopRosterEntry } from '../engine/coopWingmen';
import type { ShipId } from '../engine/types';
import { socketUrl } from './playApi';
import { buildRtcConfig, extractIceCandidate } from './rtcGuestPipe';
import type {
  CoopSnapshotPacket,
  HostSignal,
  IceCandidateInit,
  IceServer,
  RoomPhase,
  RoomReport,
  ToGuestPacket,
  ToHostPacket,
  ToHostSignal,
} from './types';

const SNAPSHOT_INTERVAL_S = 0.04;
const REPORT_INTERVAL_S = 1.0;
const KEEPALIVE_INTERVAL_S = 20.0;

interface GuestConnection {
  readonly peerId: string;
  readonly pc: RTCPeerConnection;
  channel: RTCDataChannel | null;
  joined: boolean;
  slot: number;
}

export interface HostSessionEvents {
  readonly onReady: (code: string) => void;
  readonly onRosterChange: (roster: readonly CoopRosterEntry[]) => void;
  readonly onClosed: (reason: string) => void;
}

export class HostOnlineSession {
  private signal: WebSocket | null = null;
  private iceServers: readonly IceServer[] = [];
  private relayOnly = false;
  private guests = new Map<string, GuestConnection>();
  private snapshotSeq = 0;
  private snapshotTimer = 0;
  private reportTimer = 0;
  private keepaliveTimer = 0;
  private lastReportKey = '';
  private closed = false;

  constructor(
    private readonly api: string,
    readonly code: string,
    private readonly hostKey: string,
    private readonly hostCallsign: string,
    private readonly simulation: ShootEmUpSimulation,
    private readonly events: HostSessionEvents
  ) {}

  start(): void {
    this.closed = false;
    const url = socketUrl(this.api, `/v1/rooms/${encodeURIComponent(this.code)}/host`);
    const ws = new WebSocket(url);
    this.signal = ws;

    ws.onopen = () => {
      this.sendSignal({ type: 'auth', hostKey: this.hostKey });
    };
    ws.onmessage = (event) => {
      const isText = typeof event.data === 'string' && event.data !== 'pong';
      if (!isText) return;
      this.handleSignal(event.data);
    };
    ws.onerror = () => {
      if (!this.closed) this.fail('Lost signaling connection to play server.');
    };
    ws.onclose = (event) => {
      if (this.signal !== ws) return;
      this.signal = null;
      if (!this.closed) {
        this.fail(event.reason || 'Room closed by play server.');
      }
    };
  }

  tick(dt: number): void {
    if (this.closed) return;

    this.keepaliveTimer += dt;
    const shouldPing = this.keepaliveTimer >= KEEPALIVE_INTERVAL_S;
    if (shouldPing) {
      this.keepaliveTimer = 0;
      if (this.signal?.readyState === WebSocket.OPEN) {
        try {
          this.signal.send('ping');
        } catch {
          // chemx-allow: best-effort keepalive
        }
      }
    }

    this.reportTimer += dt;
    const shouldCheckReport = this.reportTimer >= REPORT_INTERVAL_S;
    if (shouldCheckReport) {
      this.reportTimer = 0;
      this.sendReportIfChanged();
    }

    this.snapshotTimer += dt;
    const shouldBroadcast = this.snapshotTimer >= SNAPSHOT_INTERVAL_S && this.guests.size > 0;
    if (shouldBroadcast) {
      this.snapshotTimer = 0;
      this.broadcastSnapshot();
    }
  }

  close(reason = 'Host ended room'): void {
    if (this.closed) return;
    this.closed = true;
    this.sendSignal({ type: 'end', reason });
    const closingPacket: ToGuestPacket = { type: 'closed', reason };
    this.broadcastRaw(JSON.stringify(closingPacket));
    this.teardown();
  }

  private handleSignal(raw: string): void {
    let parsed: ToHostSignal;
    try {
      parsed = JSON.parse(raw) as ToHostSignal;
    } catch {
      // chemx-allow: best-effort malformed signaling message
      return;
    }
    if (parsed.type === 'ready') {
      this.iceServers = parsed.iceServers;
      this.relayOnly = parsed.relayOnly;
      this.events.onReady(this.code);
      this.events.onRosterChange(this.simulation.getCoopRoster(this.hostCallsign, 'host'));
      this.sendReportIfChanged();
      return;
    }
    if (parsed.type === 'offer') {
      void this.acceptGuestOffer(parsed.peerId, parsed.sdp);
      return;
    }
    if (parsed.type === 'ice') {
      void this.applyGuestIce(parsed.peerId, parsed.ice);
      return;
    }
    if (parsed.type === 'peer-left') {
      const guest = this.guests.get(parsed.peerId);
      const isPendingChannel = guest && guest.channel?.readyState !== 'open';
      if (isPendingChannel) this.dropGuest(parsed.peerId);
    }
  }

  private async acceptGuestOffer(peerId: string, sdp: string): Promise<void> {
    if (this.closed) return;
    this.dropGuest(peerId);

    const pc = new RTCPeerConnection(buildRtcConfig(this.iceServers, this.relayOnly));
    const guest: GuestConnection = { peerId, pc, channel: null, joined: false, slot: -1 };
    this.guests.set(peerId, guest);

    pc.onicecandidate = (event) => {
      const ice = extractIceCandidate(event);
      if (ice) this.sendSignal({ type: 'ice', peerId, ice });
    };
    pc.onconnectionstatechange = () => {
      const isDisconnected = pc.connectionState === 'failed' || pc.connectionState === 'closed';
      if (isDisconnected) this.dropGuest(peerId);
    };
    pc.ondatachannel = (event) => {
      const channel = event.channel;
      guest.channel = channel;
      channel.onmessage = (msgEvent) => {
        if (typeof msgEvent.data === 'string') {
          this.handleGuestPacket(guest, msgEvent.data);
        }
      };
      channel.onclose = () => {
        this.dropGuest(peerId);
      };
    };

    try {
      await pc.setRemoteDescription({ type: 'offer', sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (answer.sdp) {
        this.sendSignal({ type: 'answer', peerId, sdp: answer.sdp });
      }
    } catch {
      this.dropGuest(peerId);
    }
  }

  private async applyGuestIce(peerId: string, ice: IceCandidateInit): Promise<void> {
    const guest = this.guests.get(peerId);
    if (!guest) return;
    try {
      await guest.pc.addIceCandidate(ice);
    } catch {
      // chemx-allow: best-effort late ICE candidate
    }
  }

  private handleGuestPacket(guest: GuestConnection, raw: string): void {
    let packet: ToHostPacket;
    try {
      packet = JSON.parse(raw) as ToHostPacket;
    } catch {
      // chemx-allow: best-effort malformed guest packet
      return;
    }
    if (packet.type === 'join') {
      const shipId: ShipId = packet.shipId || SHIP_SEQUENCE[0];
      const wingman = this.simulation.addWingman(guest.peerId, shipId, packet.callsign);
      if (!wingman) {
        this.sendToGuest(guest, { type: 'closed', reason: 'Squadron is full (4/4).' });
        this.dropGuest(guest.peerId);
        return;
      }
      guest.joined = true;
      guest.slot = wingman.slot;
      const roster = this.simulation.getCoopRoster(this.hostCallsign, 'host');
      this.sendToGuest(guest, {
        type: 'welcome',
        peerId: guest.peerId,
        slot: wingman.slot,
        roomCode: this.code,
        roster,
      });
      this.events.onRosterChange(roster);
      this.sendReportIfChanged();
      return;
    }
    if (packet.type === 'input' && guest.joined) {
      this.simulation.applyWingmanInput(guest.peerId, packet.input);
    }
  }

  private broadcastSnapshot(): void {
    const scene = this.simulation.buildRenderScene();
    const roster = this.simulation.getCoopRoster(this.hostCallsign, 'host');
    this.snapshotSeq += 1;

    const packet: CoopSnapshotPacket = {
      type: 'snapshot',
      seq: this.snapshotSeq,
      phase: scene.hud.phase,
      stageNumber: scene.blueprint.stageNumber,
      stageSeed: scene.blueprint.seed,
      orientation: scene.blueprint.orientation,
      scrollDistance: scene.scrollDistance,
      elapsedTime: scene.elapsedTime,
      screenShake: scene.screenShake,
      stageBannerTimer: scene.stageBannerTimer,
      bossWarningTimer: scene.bossWarningTimer,
      boundsWidth: scene.bounds.width,
      boundsHeight: scene.bounds.height,
      hud: scene.hud,
      player: scene.player,
      wingmen: scene.wingmen ?? [],
      enemies: scene.enemies,
      boss: scene.boss,
      projectiles: scene.projectiles,
      powerUps: scene.powerUps,
      explosions: scene.explosions,
      roster,
    };

    this.broadcastRaw(JSON.stringify(packet));
  }

  private sendReportIfChanged(): void {
    const roster = this.simulation.getCoopRoster(this.hostCallsign, 'host');
    const gamePhase = this.simulation.getPhase();
    let phase: RoomPhase = 'playing';
    if (gamePhase === 'GAME_OVER') {
      phase = 'over';
    } else if (gamePhase === 'TITLE_MENU') {
      phase = 'muster';
    }
    let takenMask = 1;
    for (const member of roster) {
      takenMask |= 1 << member.slot;
    }
    const report: RoomReport = {
      seats: Math.min(MAX_COOP_PLAYERS, roster.length),
      taken: takenMask,
      level: Math.max(1, this.simulation.getStageNumber()),
      highest: Math.max(1, this.simulation.getStageNumber()),
      phase,
      locked: roster.length >= MAX_COOP_PLAYERS || phase === 'over',
    };
    const key = JSON.stringify(report);
    if (key === this.lastReportKey) return;
    this.lastReportKey = key;
    this.sendSignal({ type: 'report', report });
  }

  private sendToGuest(guest: GuestConnection, packet: ToGuestPacket): void {
    if (guest.channel?.readyState !== 'open') return;
    try {
      guest.channel.send(JSON.stringify(packet));
    } catch {
      // chemx-allow: best-effort guest channel closing
    }
  }

  private broadcastRaw(serialized: string): void {
    for (const guest of this.guests.values()) {
      if (guest.channel?.readyState !== 'open') continue;
      try {
        guest.channel.send(serialized);
      } catch {
        // chemx-allow: best-effort guest channel closing
      }
    }
  }

  private sendSignal(msg: HostSignal): void {
    if (this.signal?.readyState !== WebSocket.OPEN) return;
    try {
      this.signal.send(JSON.stringify(msg));
    } catch {
      // chemx-allow: best-effort signal closing
    }
  }

  private dropGuest(peerId: string): void {
    const guest = this.guests.get(peerId);
    if (!guest) return;
    this.guests.delete(peerId);
    try {
      guest.channel?.close();
    } catch {
      // chemx-allow: best-effort teardown
    }
    try {
      guest.pc.close();
    } catch {
      // chemx-allow: best-effort teardown
    }
    if (guest.joined) {
      this.simulation.removeWingman(peerId);
      this.events.onRosterChange(this.simulation.getCoopRoster(this.hostCallsign, 'host'));
      this.sendReportIfChanged();
    }
  }

  private fail(reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.teardown();
    this.events.onClosed(reason);
  }

  private teardown(): void {
    for (const peerId of [...this.guests.keys()]) {
      this.dropGuest(peerId);
    }
    this.simulation.clearWingmen();
    if (this.signal) {
      this.signal.onclose = null;
      this.signal.onmessage = null;
      try {
        this.signal.close(1000, 'done');
      } catch {
        // chemx-allow: best-effort teardown
      }
      this.signal = null;
    }
  }
}
