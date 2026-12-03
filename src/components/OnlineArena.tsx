import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Flag,
  Handshake,
  MessageSquare,
  RotateCw,
  Send,
  Swords,
  Volume2,
  VolumeX,
  BarChart3,
  Clock,
  Users,
} from 'lucide-react';
import { ChessBoard } from './ChessBoard';
import {
  playCaptureSound,
  playCheckSound,
  playGameEndSound,
  playMoveSound,
  isSoundMuted,
  setSoundMuted,
} from '../utils/sound';
import type {
  ChessMatchRecord,
  LiveGameRoom,
  OnlinePlayer,
  PlayerProfile,
} from '../types/chess';

interface OnlineArenaProps {
  profile: PlayerProfile | null;
  wsConnected: boolean;
  inQueue: boolean;
  queueTimeControl: string;
  onlinePlayers: OnlinePlayer[];
  activeRoom: LiveGameRoom | null;
  lastRoomEloDelta: { white: number; black: number } | null;
  onJoinQueue: (timeControl: string) => void;
  onLeaveQueue: () => void;
  onSendMove: (roomId: string, from: string, to: string, promotion?: string) => void;
  onResign: (roomId: string) => void;
  onOfferDraw: (roomId: string) => void;
  onRespondDraw: (roomId: string, accept: boolean) => void;
  onSendChat: (roomId: string, text: string) => void;
  onClearRoom: () => void;
  onOpenAnalysis: (match: ChessMatchRecord) => void;
  onRequireSignIn: () => void;
  savedMatchForActiveRoom: ChessMatchRecord | null;
}

const TIME_CONTROLS = [
  { id: '1+0', label: '1 Menit', category: 'Bullet' },
  { id: '3+2', label: '3+2', category: 'Blitz' },
  { id: '5+0', label: '5 Menit', category: 'Blitz' },
  { id: '10+0', label: '10 Menit', category: 'Rapid' },
  { id: '15+10', label: '15+10', category: 'Klasik' },
];

const QUICK_CHATS = ['Selamat bertanding!', 'Langkah bagus!', 'Skak!', 'Terima kasih!'];

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function OnlineArena({
  profile,
  wsConnected,
  inQueue,
  queueTimeControl,
  onlinePlayers,
  activeRoom,
  lastRoomEloDelta,
  onJoinQueue,
  onLeaveQueue,
  onSendMove,
  onResign,
  onOfferDraw,
  onRespondDraw,
  onSendChat,
  onClearRoom,
  onOpenAnalysis,
  onRequireSignIn,
  savedMatchForActiveRoom,
}: OnlineArenaProps) {
  const [selectedTc, setSelectedTc] = useState('5+0');
  const [flipped, setFlipped] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [muted, setMutedState] = useState(isSoundMuted());
  const [displayWhiteMs, setDisplayWhiteMs] = useState(0);
  const [displayBlackMs, setDisplayBlackMs] = useState(0);
  const prevMovesLenRef = useRef(0);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Sync clock countdown smoothly while active
  useEffect(() => {
    if (!activeRoom) return;
    setDisplayWhiteMs(activeRoom.whiteTimeMs);
    setDisplayBlackMs(activeRoom.blackTimeMs);
  }, [activeRoom]);

  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'active' || activeRoom.movesSan.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      if (activeRoom.turn === 'w') {
        setDisplayWhiteMs((t) => Math.max(0, t - 250));
      } else {
        setDisplayBlackMs((t) => Math.max(0, t - 250));
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [activeRoom]);

  // Sound feedback when moves arrive
  useEffect(() => {
    if (!activeRoom) {
      prevMovesLenRef.current = 0;
      return;
    }
    if (activeRoom.movesSan.length > prevMovesLenRef.current) {
      const latestSan = activeRoom.movesSan[activeRoom.movesSan.length - 1] || '';
      if (activeRoom.inCheck) playCheckSound();
      else if (latestSan.includes('x')) playCaptureSound();
      else playMoveSound();
      prevMovesLenRef.current = activeRoom.movesSan.length;
    }
    if (activeRoom.status === 'ended') {
      const myColor = activeRoom.white.uid === profile?.uid ? 'white' : 'black';
      playGameEndSound(activeRoom.winner === myColor);
    }
  }, [activeRoom, profile?.uid]);

  // Auto scroll in-game chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeRoom?.chatMessages.length]);

  const movePairs = useMemo(() => {
    if (!activeRoom) return [];
    const pairs: { num: number; w?: string; b?: string }[] = [];
    for (let i = 0; i < activeRoom.movesSan.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        w: activeRoom.movesSan[i],
        b: activeRoom.movesSan[i + 1],
      });
    }
    return pairs;
  }, [activeRoom]);

  if (!activeRoom) {
    return (
      <div className="space-y-8">
        {/* Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-[#161B22] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="text-xs font-medium text-emerald-400">
                Arena Daring Berperingkat ELO
              </div>
              <h1 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight leading-tight max-w-xl [text-wrap:balance]">
                Tanding catur langsung dengan pencocokan ELO otomatis
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Pilih kontrol waktu favorit Anda, bertanding melawan pecatur daring secara
                real-time, berkomunikasi lewat pesan dalam game, dan bedah setiap langkah seusai
                pertandingan.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-400 mb-2.5">Pilih Kontrol Waktu</p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      disabled={inQueue}
                      onClick={() => setSelectedTc(tc.id)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selectedTc === tc.id
                          ? 'bg-emerald-600/20 border-emerald-500 text-white'
                          : 'bg-[#0E1116] border-white/10 text-slate-300 hover:border-white/25'
                      } disabled:opacity-60`}
                    >
                      <div className="text-sm font-mono font-semibold tabular-nums">{tc.id}</div>
                      <div className="text-[11px] text-slate-400">{tc.category}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {!profile ? (
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Masuk dengan Google untuk Bertanding
                  </button>
                ) : inQueue ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="px-4 py-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-sm text-emerald-200 inline-flex items-center gap-2.5">
                      <Clock className="w-4 h-4 animate-spin" />
                      <span>Mencari lawan ({queueTimeControl})...</span>
                    </div>
                    <button
                      type="button"
                      onClick={onLeaveQueue}
                      className="px-4 py-3 rounded-xl bg-[#212832] hover:bg-[#2A3340] text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Batalkan Antrean
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={() => onJoinQueue(selectedTc)}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="w-4 h-4" />
                    Cari Lawan Daring ({selectedTc})
                  </button>
                )}

                {profile && (
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    Peringkat Anda: <span className="text-white font-semibold">{profile.elo}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 bg-[#161B22] min-h-[260px]">
            <img
              src="/src/assets/images/chess_hero_banner_1796287090530.jpg"
              alt="Bidak catur kayu Staunton di papan turnamen"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E1116] via-[#0E1116]/35 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs text-emerald-300 font-medium">Lobi Turnamen Aktif</p>
                <p className="text-lg font-semibold text-white">
                  {onlinePlayers.length} Pecatur Terhubung
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Connected Players Strip */}
        <div className="bg-[#161B22] border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">Pecatur Daring Saat Ini</h2>
            </div>
            <span className="text-xs text-slate-400">
              Gunakan tab Teman untuk menantang secara langsung
            </span>
          </div>

          {onlinePlayers.length === 0 ? (
            <p className="text-sm text-slate-400">
              Belum ada pemain lain yang terhubung ke lobi saat ini. Masuk dan buka tab kedua atau
              ajak teman untuk bertanding secara langsung.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {onlinePlayers.map((p) => (
                <div
                  key={p.uid}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#0E1116] border border-white/10"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{p.displayName}</div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      {p.elo} ELO ·{' '}
                      {p.status === 'playing'
                        ? 'Bertanding'
                        : p.status === 'queue'
                          ? 'Mencari Lawan'
                          : 'Siap'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Active or Ended Match Room
  const myUid = profile?.uid || '';
  const amWhite = activeRoom.white.uid === myUid;
  const amBlack = activeRoom.black.uid === myUid;
  const myColor: 'w' | 'b' = amBlack ? 'b' : 'w';
  const orientation: 'w' | 'b' = flipped ? (myColor === 'w' ? 'b' : 'w') : myColor;

  const topPlayer = orientation === 'w' ? activeRoom.black : activeRoom.white;
  const bottomPlayer = orientation === 'w' ? activeRoom.white : activeRoom.black;
  const topClockMs = orientation === 'w' ? displayBlackMs : displayWhiteMs;
  const bottomClockMs = orientation === 'w' ? displayWhiteMs : displayBlackMs;
  const topTurn =
    activeRoom.status === 'active' &&
    ((orientation === 'w' && activeRoom.turn === 'b') ||
      (orientation === 'b' && activeRoom.turn === 'w'));
  const bottomTurn =
    activeRoom.status === 'active' &&
    ((orientation === 'w' && activeRoom.turn === 'w') ||
      (orientation === 'b' && activeRoom.turn === 'b'));

  const canMove =
    activeRoom.status === 'active' &&
    ((amWhite && activeRoom.turn === 'w') || (amBlack && activeRoom.turn === 'b'));

  const drawOfferedToMe =
    activeRoom.status === 'active' &&
    activeRoom.drawOfferBy &&
    ((amWhite && activeRoom.drawOfferBy === 'black') ||
      (amBlack && activeRoom.drawOfferBy === 'white'));

  function handleLocalBoardMove(from: string, to: string, promotion?: string): boolean {
    if (!activeRoom || !canMove) return false;
    try {
      const checkChess = new Chess(activeRoom.fen);
      const test = checkChess.move({ from, to, promotion: promotion || 'q' });
      if (!test) return false;
    } catch {
      return false;
    }
    onSendMove(activeRoom.roomId, from, to, promotion);
    return true;
  }

  function handleSubmitChat(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRoom || !chatInput.trim()) return;
    onSendChat(activeRoom.roomId, chatInput.trim());
    setChatInput('');
  }

  const fallbackMatchObj: ChessMatchRecord = savedMatchForActiveRoom || {
    matchId: activeRoom.roomId,
    ownerId: myUid,
    mode: activeRoom.mode,
    timeControl: activeRoom.timeControl,
    whiteId: activeRoom.white.uid,
    whiteName: activeRoom.white.displayName,
    whiteElo: activeRoom.white.elo,
    blackId: activeRoom.black.uid,
    blackName: activeRoom.black.displayName,
    blackElo: activeRoom.black.elo,
    winner: activeRoom.winner || 'draw',
    reason: activeRoom.reason || 'Selesai',
    pgn: activeRoom.pgn,
    movesSan: activeRoom.movesSan,
    evals: [],
    accuracyWhite: 0,
    accuracyBlack: 0,
    eloDeltaWhite: lastRoomEloDelta?.white || 0,
    eloDeltaBlack: lastRoomEloDelta?.black || 0,
    participantIds: [activeRoom.white.uid, activeRoom.black.uid],
    isPublic: true,
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Player Bars & Board */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        {/* Top Opponent Bar */}
        <div className="w-full max-w-[580px] flex items-center justify-between gap-4 bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5">
          <div>
            <div className="text-sm font-semibold text-white">{topPlayer.displayName}</div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {topPlayer.elo} ELO {topTurn ? '· Sedang berpikir' : ''}
            </div>
          </div>
          <div
            className={`px-3.5 py-1.5 rounded-lg font-mono text-base font-semibold tabular-nums border ${
              topTurn
                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-200'
                : 'bg-[#0E1116] border-white/10 text-slate-300'
            }`}
          >
            {formatClock(topClockMs)}
          </div>
        </div>

        {/* Chessboard */}
        <ChessBoard
          fen={activeRoom.fen}
          orientation={orientation}
          interactive={canMove}
          allowedColor={myColor}
          lastMove={activeRoom.lastMove}
          onMove={handleLocalBoardMove}
        />

        {/* Bottom Player Bar */}
        <div className="w-full max-w-[580px] flex items-center justify-between gap-4 bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5">
          <div>
            <div className="text-sm font-semibold text-white">{bottomPlayer.displayName}</div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {bottomPlayer.elo} ELO {bottomTurn ? '· Giliran Anda' : ''}
            </div>
          </div>
          <div
            className={`px-3.5 py-1.5 rounded-lg font-mono text-base font-semibold tabular-nums border ${
              bottomTurn
                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-200'
                : 'bg-[#0E1116] border-white/10 text-slate-300'
            }`}
          >
            {formatClock(bottomClockMs)}
          </div>
        </div>
      </div>

      {/* Right: Controls, Result Banner, Move List & In-Game Messaging */}
      <div className="lg:col-span-5 space-y-4">
        {/* Post-Game Result Banner */}
        {activeRoom.status === 'ended' && (
          <div className="bg-[#161B22] border border-emerald-500/40 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">
                {activeRoom.winner === 'draw'
                  ? 'Pertandingan Seri'
                  : activeRoom.winner === 'white'
                    ? `${activeRoom.white.displayName} Menang`
                    : `${activeRoom.black.displayName} Menang`}
              </h3>
              <span className="text-xs font-mono text-emerald-300 tabular-nums">
                {lastRoomEloDelta
                  ? `ELO ${
                      amWhite
                        ? lastRoomEloDelta.white >= 0
                          ? `+${lastRoomEloDelta.white}`
                          : lastRoomEloDelta.white
                        : lastRoomEloDelta.black >= 0
                          ? `+${lastRoomEloDelta.black}`
                          : lastRoomEloDelta.black
                    }`
                  : ''}
              </span>
            </div>
            <p className="text-xs text-slate-300">Alasan: {activeRoom.reason}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenAnalysis(fallbackMatchObj)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                Analisis Pertandingan
              </button>
              <button
                type="button"
                onClick={onClearRoom}
                className="px-4 py-2 rounded-lg bg-[#212832] hover:bg-[#2B3442] text-slate-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Kembali ke Lobi
              </button>
            </div>
          </div>
        )}

        {/* Incoming Draw Offer */}
        {drawOfferedToMe && (
          <div className="bg-[#161B22] border border-amber-500/40 rounded-xl p-4 flex items-center justify-between gap-3">
            <span className="text-xs text-amber-200">Lawan menawarkan hasil seri.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRespondDraw(activeRoom.roomId, true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
              >
                Terima
              </button>
              <button
                type="button"
                onClick={() => onRespondDraw(activeRoom.roomId, false)}
                className="px-3 py-1.5 rounded-lg bg-[#212832] hover:bg-[#2C3544] text-slate-200 text-xs font-medium cursor-pointer"
              >
                Tolak
              </button>
            </div>
          </div>
        )}

        {/* Match Actions */}
        <div className="bg-[#161B22] border border-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="px-3 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Putar
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setSoundMuted(next);
                setMutedState(next);
              }}
              aria-label="Suara papan"
              className="p-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {activeRoom.status === 'active' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOfferDraw(activeRoom.roomId)}
                className="px-3 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Handshake className="w-3.5 h-3.5" />
                Seri
              </button>
              <button
                type="button"
                onClick={() => onResign(activeRoom.roomId)}
                className="px-3 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/30 text-xs text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                Menyerah
              </button>
            </div>
          )}
        </div>

        {/* Move Notation History */}
        <div className="bg-[#161B22] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Catatan Langkah</span>
            <span className="font-mono">{activeRoom.timeControl}</span>
          </div>
          <div className="max-h-36 overflow-y-auto chess-scroll space-y-1 text-xs font-mono">
            {movePairs.length === 0 ? (
              <p className="text-slate-500 font-sans">Menunggu langkah pembukaan Putih...</p>
            ) : (
              movePairs.map((pair) => (
                <div key={pair.num} className="grid grid-cols-12 gap-2 py-0.5">
                  <span className="col-span-2 text-slate-500 tabular-nums">{pair.num}.</span>
                  <span className="col-span-5 text-slate-200">{pair.w}</span>
                  <span className="col-span-5 text-slate-300">{pair.b || ''}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* In-Game Messaging Panel */}
        <div className="bg-[#161B22] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>Pesan Dalam Game</span>
          </div>

          <div
            ref={chatScrollRef}
            className="h-44 overflow-y-auto chess-scroll space-y-2 bg-[#0E1116] border border-white/10 rounded-lg p-3"
          >
            {activeRoom.chatMessages.length === 0 ? (
              <p className="text-xs text-slate-500">
                Kirim pesan atau sapa lawan Anda selama pertandingan berlangsung.
              </p>
            ) : (
              activeRoom.chatMessages.map((msg) => {
                const isMine = msg.senderUid === myUid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] text-slate-500 mb-0.5">{msg.senderName}</span>
                    <div
                      className={`px-3 py-1.5 rounded-lg text-xs max-w-[85%] break-words ${
                        isMine
                          ? 'bg-emerald-600/25 text-emerald-100 border border-emerald-500/30'
                          : 'bg-[#1B222C] text-slate-200 border border-white/10'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHATS.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => onSendChat(activeRoom.roomId, phrase)}
                className="px-2.5 py-1 rounded-md bg-[#0E1116] hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 transition-colors cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmitChat} className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={300}
              placeholder="Tulis pesan ke lawan..."
              className="flex-1 bg-[#0E1116] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              aria-label="Kirim pesan"
              className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
