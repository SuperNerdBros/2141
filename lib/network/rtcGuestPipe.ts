import { socketUrl } from './playApi';
import {
  GAME_CHANNEL,
  PROTOCOL_VERSION,
  type GuestSignal,
  type IceCandidateInit,
  type IceServer,
  type ToGuestSignal,
} from './types';

export interface GuestPipeHandlers {
  readonly onOpen: () => void;
  readonly onMessage: (text: string) => void;
  readonly onClose: (reason: string) => void;
}

export function buildRtcConfig(iceServers: readonly IceServer[], relayOnly: boolean): RTCConfiguration {
  return {
    iceServers: iceServers.map((server) => ({
      urls: typeof server.urls === 'string' ? server.urls : [...server.urls],
      ...(server.username ? { username: server.username } : {}),
      ...(server.credential ? { credential: server.credential } : {}),
    })),
    iceTransportPolicy: relayOnly ? 'relay' : 'all',
  };
}

export function extractIceCandidate(event: RTCPeerConnectionIceEvent): IceCandidateInit | null {
  const candidate = event.candidate?.candidate;
  if (!candidate) return null;
  return {
    candidate,
    sdpMid: event.candidate?.sdpMid ?? null,
    sdpMLineIndex: event.candidate?.sdpMLineIndex ?? null,
  };
}

export class RtcGuestPipe {
  private handlers: GuestPipeHandlers | null = null;
  private signal: WebSocket | null = null;
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private earlyIce: IceCandidateInit[] = [];
  private answered = false;
  private closed = false;

  constructor(
    private readonly api: string,
    private readonly code: string
  ) {}

  open(handlers: GuestPipeHandlers): void {
    this.handlers = handlers;
    this.closed = false;
    // The room refuses a guest whose protocol differs from the host's, so say which one this build speaks.
    const url = socketUrl(this.api, `/v1/rooms/${encodeURIComponent(this.code)}/guest?protocol=${PROTOCOL_VERSION}`);
    const ws = new WebSocket(url);
    this.signal = ws;

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      this.handleSignal(event.data);
    };
    ws.onerror = () => {
      const channelNotOpen = this.channel?.readyState !== 'open';
      if (channelNotOpen) this.fail('Could not reach the host room.');
    };
    ws.onclose = (event) => {
      if (this.signal !== ws) return;
      this.signal = null;
      const channelNotOpen = this.channel?.readyState !== 'open';
      if (channelNotOpen) {
        const reason = event.reason || (event.code === 4404 ? 'Room no longer exists.' : 'Host disconnected.');
        this.fail(reason);
      }
    };
  }

  send(text: string): void {
    if (this.channel?.readyState !== 'open') return;
    try {
      this.channel.send(text);
    } catch {
      // chemx-allow: best-effort channel closing
    }
  }

  close(): void {
    this.closed = true;
    this.teardown();
  }

  private handleSignal(raw: string): void {
    let parsed: ToGuestSignal;
    try {
      parsed = JSON.parse(raw) as ToGuestSignal;
    } catch {
      return;
    }
    if (parsed.type === 'admitted') {
      void this.beginOffer(parsed.iceServers, parsed.relayOnly);
      return;
    }
    if (parsed.type === 'answer') {
      void this.applyAnswer(parsed.sdp);
      return;
    }
    if (parsed.type === 'ice') {
      void this.applyIce(parsed.ice);
      return;
    }
    if (parsed.type === 'peer-left') {
      this.fail('Host closed the room.');
    }
  }

  private async beginOffer(iceServers: readonly IceServer[], relayOnly: boolean): Promise<void> {
    if (this.closed) return;
    try {
      const pc = new RTCPeerConnection(buildRtcConfig(iceServers, relayOnly));
      this.pc = pc;

      pc.onicecandidate = (event) => {
        const ice = extractIceCandidate(event);
        if (ice) this.sendSignal({ type: 'ice', ice });
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          this.fail('Lost connection to the host.');
        }
      };

      const channel = pc.createDataChannel(GAME_CHANNEL, { ordered: false, maxRetransmits: 0 });
      this.channel = channel;

      channel.onopen = () => {
        if (this.signal) {
          this.signal.onclose = null;
          this.signal.close(1000, 'connected');
          this.signal = null;
        }
        this.handlers?.onOpen();
      };
      channel.onmessage = (event) => {
        if (typeof event.data === 'string') {
          this.handlers?.onMessage(event.data);
        }
      };
      channel.onclose = () => {
        this.fail('Disconnected from host.');
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (offer.sdp) {
        this.sendSignal({ type: 'offer', sdp: offer.sdp });
      }
    } catch {
      this.fail('WebRTC connection setup failed.');
    }
  }

  private async applyAnswer(sdp: string): Promise<void> {
    if (!this.pc || this.closed) return;
    try {
      await this.pc.setRemoteDescription({ type: 'answer', sdp });
      this.answered = true;
      for (const ice of this.earlyIce) {
        await this.pc.addIceCandidate(ice);
      }
      this.earlyIce = [];
    } catch {
      this.fail('Could not complete WebRTC handshake.');
    }
  }

  private async applyIce(ice: IceCandidateInit): Promise<void> {
    if (!this.pc || this.closed) return;
    if (!this.answered) {
      this.earlyIce.push(ice);
      return;
    }
    try {
      await this.pc.addIceCandidate(ice);
    } catch {
      // chemx-allow: best-effort late ICE candidate
    }
  }

  private sendSignal(msg: GuestSignal): void {
    if (this.signal?.readyState !== WebSocket.OPEN) return;
    try {
      this.signal.send(JSON.stringify(msg));
    } catch {
      // chemx-allow: best-effort signal closing
    }
  }

  private fail(reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.teardown();
    this.handlers?.onClose(reason);
  }

  private teardown(): void {
    if (this.channel) {
      this.channel.onopen = null;
      this.channel.onmessage = null;
      this.channel.onclose = null;
      try {
        this.channel.close();
      } catch {
        // chemx-allow: best-effort teardown
      }
      this.channel = null;
    }
    if (this.pc) {
      this.pc.onicecandidate = null;
      this.pc.onconnectionstatechange = null;
      try {
        this.pc.close();
      } catch {
        // chemx-allow: best-effort teardown
      }
      this.pc = null;
    }
    if (this.signal) {
      this.signal.onclose = null;
      this.signal.onmessage = null;
      try {
        this.signal.close();
      } catch {
        // chemx-allow: best-effort teardown
      }
      this.signal = null;
    }
  }
}
