import type { CoopRosterEntry, WingmanInput } from '../engine/coopWingmen';
import type { ParticleSystem } from '../engine/particleSystem';
import { generateStageBlueprint } from '../engine/proceduralLevel';
import type { RenderSceneState } from '../engine/renderer';
import type {
  Bounds,
  ShipId,
  StageBlueprint,
  StageOrientation,
  StarEntity,
} from '../engine/types';
import type { CanvasButtonHitbox, CanvasPointerState } from '../engine/ui/types';
import { RtcGuestPipe } from './rtcGuestPipe';
import type { CoopSnapshotPacket, ToGuestPacket, ToHostPacket } from './types';

const INPUT_SEND_INTERVAL_S = 1 / 30;

export interface GuestSessionEvents {
  readonly onWelcome: (peerId: string, slot: number, roster: readonly CoopRosterEntry[]) => void;
  readonly onRosterChange: (roster: readonly CoopRosterEntry[]) => void;
  readonly onClosed: (reason: string) => void;
}

export class GuestOnlineSession {
  private readonly pipe: RtcGuestPipe;
  private peerId: string | null = null;
  private latestSnapshot: CoopSnapshotPacket | null = null;
  private cachedBlueprint: StageBlueprint | null = null;
  private cachedKey = '';
  private inputTimer = 0;
  private lastRosterKey = '';
  private closed = false;

  constructor(
    api: string,
    readonly code: string,
    private readonly callsign: string,
    private readonly shipId: ShipId,
    private readonly events: GuestSessionEvents
  ) {
    this.pipe = new RtcGuestPipe(api, code);
  }

  start(): void {
    this.closed = false;
    this.pipe.open({
      onOpen: () => {
        const joinPacket: ToHostPacket = {
          type: 'join',
          callsign: this.callsign || 'WINGMAN',
          shipId: this.shipId,
        };
        this.pipe.send(JSON.stringify(joinPacket));
      },
      onMessage: (text) => this.handleMessage(text),
      onClose: (reason) => {
        if (this.closed) return;
        this.closed = true;
        this.events.onClosed(reason);
      },
    });
  }

  tick(dt: number, localInput: WingmanInput): void {
    if (this.closed || !this.peerId) return;
    this.inputTimer += dt;
    const shouldSendInput = this.inputTimer >= INPUT_SEND_INTERVAL_S;
    if (!shouldSendInput) return;
    this.inputTimer = 0;
    const packet: ToHostPacket = { type: 'input', input: localInput };
    this.pipe.send(JSON.stringify(packet));
  }

  hasSnapshot(): boolean {
    return this.latestSnapshot !== null;
  }

  buildRenderScene(
    fallbackBounds: Bounds,
    particleSystem: ParticleSystem,
    stars: StarEntity[],
    pointer: CanvasPointerState,
    hitboxes: CanvasButtonHitbox[]
  ): RenderSceneState | null {
    const snap = this.latestSnapshot;
    if (!snap) return null;

    const blueprint = this.resolveBlueprint(snap.stageNumber, snap.orientation, snap.stageSeed);
    const showPlayer = snap.phase !== 'TITLE_MENU' && snap.phase !== 'GAME_OVER';

    return {
      bounds: {
        width: snap.boundsWidth || fallbackBounds.width,
        height: snap.boundsHeight || fallbackBounds.height,
      },
      blueprint,
      hud: snap.hud,
      selectedOrientation: snap.orientation,
      selectedShipId: this.shipId,
      pointer,
      hitboxes,
      scrollDistance: snap.scrollDistance,
      elapsedTime: snap.elapsedTime,
      screenShake: snap.screenShake,
      stars,
      player: snap.player,
      wingmen: snap.wingmen,
      enemies: [...snap.enemies],
      boss: snap.boss,
      projectiles: [...snap.projectiles],
      powerUps: [...snap.powerUps],
      particleSystem,
      explosions: [...snap.explosions],
      bossWarningTimer: snap.bossWarningTimer,
      stageBannerTimer: snap.stageBannerTimer,
      floatingTexts: [],
      showPlayer,
    };
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.pipe.close();
  }

  private handleMessage(raw: string): void {
    let packet: ToGuestPacket;
    try {
      packet = JSON.parse(raw) as ToGuestPacket;
    } catch {
      // chemx-allow: best-effort malformed host packet
      return;
    }
    if (packet.type === 'welcome') {
      this.peerId = packet.peerId;
      const marked = this.markLocalRoster(packet.roster);
      this.events.onWelcome(packet.peerId, packet.slot, marked);
      return;
    }
    if (packet.type === 'snapshot') {
      const isOutOfOrder = this.latestSnapshot && packet.seq <= this.latestSnapshot.seq;
      if (isOutOfOrder) return;
      this.latestSnapshot = packet;
      const rosterKey = packet.roster.map((item) => `${item.id}:${item.lives}`).join(',');
      if (rosterKey !== this.lastRosterKey) {
        this.lastRosterKey = rosterKey;
        this.events.onRosterChange(this.markLocalRoster(packet.roster));
      }
      return;
    }
    if (packet.type === 'closed') {
      this.closed = true;
      this.pipe.close();
      this.events.onClosed(packet.reason || 'Host closed the room.');
    }
  }

  private markLocalRoster(roster: readonly CoopRosterEntry[]): CoopRosterEntry[] {
    return roster.map((entry) => ({
      ...entry,
      isLocal: entry.id === this.peerId,
    }));
  }

  private resolveBlueprint(
    stageNumber: number,
    orientation: StageOrientation,
    seed: number
  ): StageBlueprint {
    const key = `${stageNumber}:${orientation}:${seed}`;
    if (this.cachedBlueprint && this.cachedKey === key) {
      return this.cachedBlueprint;
    }
    this.cachedBlueprint = generateStageBlueprint(stageNumber, orientation, seed);
    this.cachedKey = key;
    return this.cachedBlueprint;
  }
}
