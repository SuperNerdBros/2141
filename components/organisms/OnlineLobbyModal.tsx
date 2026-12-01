'use client';

import { useEffect, useState } from 'react';
import { Copy, Check, Globe, Lock, Radio, RefreshCw, Users, X, Zap } from 'lucide-react';
import type { OnlineRoomController } from '@/lib/network/onlineController';
import { normalizeRoomCode } from '@/lib/network/playApi';
import type { OnlineUiState, RoomCard, RoomVisibility } from '@/lib/network/types';

const CALLSIGN_STORAGE_KEY = '2141.pilot.callsign';

interface OnlineLobbyModalProps {
  readonly controller: OnlineRoomController;
  readonly state: OnlineUiState;
  readonly isOpen: boolean;
  readonly initialRoomCode: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly onReturnFocusToCanvas: () => void;
}

function readStoredCallsign(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(CALLSIGN_STORAGE_KEY) ?? '';
  } catch {
    // chemx-allow: best-effort storage unavailable
    return '';
  }
}

function writeStoredCallsign(value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CALLSIGN_STORAGE_KEY, value);
  } catch {
    // chemx-allow: best-effort storage unavailable
  }
}

export function OnlineLobbyModal({
  controller,
  state,
  isOpen,
  initialRoomCode,
  onOpenChange,
  onReturnFocusToCanvas,
}: OnlineLobbyModalProps) {
  const [tab, setTab] = useState<'host' | 'join'>(initialRoomCode ? 'join' : 'host');
  const [visibility, setVisibility] = useState<RoomVisibility>('private');
  const [callsign, setCallsign] = useState<string>(() => readStoredCallsign());
  const [codeInput, setCodeInput] = useState<string>(initialRoomCode);
  const [publicRooms, setPublicRooms] = useState<RoomCard[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);

  const isConnected = state.role === 'host' || state.role === 'guest';
  const isBusy = state.role === 'hosting' || state.role === 'joining';

  useEffect(() => {
    if (!isOpen || tab !== 'join' || isConnected) return;
    let active = true;
    setLoadingRooms(true);
    void controller.fetchPublicRooms().then((rooms) => {
      if (!active) return;
      setPublicRooms(rooms);
      setLoadingRooms(false);
    });
    return () => {
      active = false;
    };
  }, [controller, isOpen, tab, isConnected]);

  const handleCallsignChange = (value: string) => {
    const cleaned = value.toUpperCase().slice(0, 12);
    setCallsign(cleaned);
    writeStoredCallsign(cleaned);
  };

  const handleCopyInvite = async () => {
    if (!state.inviteUrl) return;
    try {
      await navigator.clipboard.writeText(state.inviteUrl);
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 1800);
    } catch {
      // chemx-allow: best-effort clipboard blocked
    }
  };

  const handleCloseModal = () => {
    onOpenChange(false);
    onReturnFocusToCanvas();
  };

  const handleHostNew = async (preserveCurrentRun: boolean) => {
    await controller.hostRoom(visibility, callsign, preserveCurrentRun);
  };

  const handleJoinCode = async (targetCode: string) => {
    const ok = await controller.joinByCode(targetCode, callsign);
    if (ok) {
      onOpenChange(false);
      onReturnFocusToCanvas();
    }
  };

  const handleQuickMatch = async () => {
    await controller.quickMatch(callsign);
  };

  const handleRefreshRooms = async () => {
    setLoadingRooms(true);
    const rooms = await controller.fetchPublicRooms();
    setPublicRooms(rooms);
    setLoadingRooms(false);
  };

  const handleLaunchMission = () => {
    controller.launchHostedMission();
    handleCloseModal();
  };

  return (
    <>
      {isConnected && state.roomCode && !isOpen && (
        <div className="fixed top-3 left-3 z-30 flex items-center gap-1.5 font-mono">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="flex items-center gap-1.5 rounded border border-sky-400/40 bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-sky-300 backdrop-blur-md transition hover:border-sky-300 hover:bg-slate-900/90"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'COPIED' : state.roomCode}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            className="flex items-center gap-1.5 rounded border border-cyan-400/50 bg-slate-950/85 px-2.5 py-1 text-[11px] font-bold text-cyan-200 backdrop-blur-md transition hover:bg-cyan-500/20"
          >
            <Users className="h-3 w-3 text-[#62c9ff]" />
            <span>{state.roster.length}/4</span>
          </button>
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#62c9ff]/35 bg-slate-950/92 p-5 text-slate-100 shadow-2xl shadow-cyan-950/50 backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-[#62c9ff]" />
                <h2 className="font-mono text-sm font-bold tracking-widest text-[#62c9ff]">
                  2141 ONLINE SQUADRON
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close online lobby"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {state.error && (
              <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {state.error}
              </div>
            )}

            {isConnected && state.roomCode ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#62c9ff]/30 bg-slate-900/75 p-4 text-center">
                  <div className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
                    {state.role === 'host' ? `Hosting ${state.visibility} room` : 'Connected to room'}
                  </div>
                  <div className="mt-1 font-mono text-3xl font-bold tracking-[0.25em] text-[#62c9ff]">
                    {state.roomCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'INVITE LINK COPIED' : 'COPY INVITE LINK'}</span>
                  </button>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between font-mono text-xs text-slate-400">
                    <span>SQUADRON ROSTER</span>
                    <span>{state.roster.length} / 4 PILOTS</span>
                  </div>
                  <div className="space-y-1.5">
                    {state.roster.map((pilot) => (
                      <div
                        key={pilot.id}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 font-mono text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: pilot.accentColor }}
                          />
                          <span className="font-bold text-slate-100">{pilot.callsign}</span>
                          {pilot.isHost && (
                            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                              HOST
                            </span>
                          )}
                          {pilot.isLocal && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              YOU
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400">
                          {pilot.shipId.toUpperCase()} · {pilot.lives} HP
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => controller.disconnect()}
                    className="rounded-lg border border-rose-500/40 px-3 py-2 font-mono text-xs font-bold text-rose-300 transition hover:bg-rose-500/15"
                  >
                    {state.role === 'host' ? 'CLOSE ROOM' : 'LEAVE ROOM'}
                  </button>
                  {state.role === 'host' ? (
                    <button
                      type="button"
                      onClick={handleLaunchMission}
                      className="rounded-lg bg-[#62c9ff] px-4 py-2 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      {state.gamePhase === 'PAUSED' ? 'RESUME MISSION' : 'LAUNCH MISSION'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="rounded-lg bg-[#62c9ff] px-4 py-2 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      RETURN TO FLIGHT
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Pilot Callsign
                  </label>
                  <input
                    type="text"
                    value={callsign}
                    onChange={(event) => handleCallsignChange(event.target.value)}
                    placeholder="VIPER-1"
                    maxLength={12}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-xs uppercase text-slate-100 placeholder:text-slate-500 focus:border-[#62c9ff] focus:outline-none"
                  />
                </div>

                {state.canHostCurrentRun && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleHostNew(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2.5 font-mono text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <Zap className="h-4 w-4" />
                    <span>HOST CURRENT RUN (KEEP STAGE &amp; SCORE)</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900/90 p-1 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => setTab('host')}
                    className={`rounded-lg py-1.5 font-bold transition ${
                      tab === 'host' ? 'bg-[#62c9ff] text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    HOST ROOM
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('join')}
                    className={`rounded-lg py-1.5 font-bold transition ${
                      tab === 'join' ? 'bg-[#62c9ff] text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    JOIN ROOM
                  </button>
                </div>

                {tab === 'host' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => setVisibility('private')}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 font-bold transition ${
                          visibility === 'private'
                            ? 'border-[#62c9ff] bg-[#62c9ff]/15 text-[#62c9ff]'
                            : 'border-slate-800 bg-slate-900/60 text-slate-400'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>PRIVATE</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibility('public')}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 font-bold transition ${
                          visibility === 'public'
                            ? 'border-[#62c9ff] bg-[#62c9ff]/15 text-[#62c9ff]'
                            : 'border-slate-800 bg-slate-900/60 text-slate-400'
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" />
                        <span>PUBLIC</span>
                      </button>
                    </div>

                    <p className="text-xs text-slate-400">
                      {visibility === 'private'
                        ? 'Creates an invite-only 6-character code and shareable link for up to 4 pilots.'
                        : 'Lists your squadron in the public 2141 lobby so other pilots can quick-match in.'}
                    </p>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleHostNew(false)}
                      className="w-full rounded-xl bg-[#62c9ff] px-4 py-2.5 font-mono text-xs font-bold tracking-wider text-slate-950 transition hover:bg-sky-300 disabled:opacity-50"
                    >
                      {isBusy ? state.statusMessage.toUpperCase() : `OPEN ${visibility.toUpperCase()} ROOM`}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={codeInput}
                        onChange={(event) => setCodeInput(event.target.value.toUpperCase().slice(0, 6))}
                        placeholder="ROOM CODE"
                        maxLength={6}
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-sm font-bold tracking-widest uppercase text-slate-100 placeholder:text-slate-500 focus:border-[#62c9ff] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !normalizeRoomCode(codeInput)}
                        onClick={() => void handleJoinCode(codeInput)}
                        className="rounded-lg bg-[#62c9ff] px-4 py-2 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-300 disabled:opacity-40"
                      >
                        JOIN
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickMatch()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#62c9ff]/40 bg-sky-500/10 px-3 py-2 font-mono text-xs font-bold text-[#62c9ff] transition hover:bg-sky-500/20 disabled:opacity-50"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>{isBusy ? state.statusMessage.toUpperCase() : 'QUICK MATCH PUBLIC SQUADRON'}</span>
                    </button>

                    <div className="border-t border-slate-800 pt-3">
                      <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-slate-400">
                        <span>OPEN PUBLIC SQUADRONS</span>
                        <button
                          type="button"
                          onClick={() => void handleRefreshRooms()}
                          className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                        >
                          <RefreshCw className={`h-3 w-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                          <span>REFRESH</span>
                        </button>
                      </div>

                      {publicRooms.length === 0 ? (
                        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 px-3 py-3 text-center font-mono text-xs text-slate-500">
                          {loadingRooms ? 'Scanning sectors...' : 'No open public squadrons right now.'}
                        </div>
                      ) : (
                        <div className="max-h-40 space-y-1.5 overflow-y-auto">
                          {publicRooms.map((room) => (
                            <div
                              key={room.code}
                              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/75 px-3 py-2 font-mono text-xs"
                            >
                              <div>
                                <span className="font-bold tracking-wider text-sky-300">{room.code}</span>
                                <span className="ml-2 text-slate-400">
                                  STAGE {room.level} · {room.seats}/{room.maxSeats}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleJoinCode(room.code)}
                                className="rounded bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/35"
                              >
                                JOIN
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
