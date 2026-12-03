import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BarChart3,
  Cpu,
  Flag,
  RotateCcw,
  RotateCw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChessBoard } from './ChessBoard';
import {
  BOT_OPPONENTS,
  analyzeFullGame,
  computeClientEloDelta,
  findBestMove,
} from '../engine/chessAI';
import {
  isSoundMuted,
  playCaptureSound,
  playCheckSound,
  playGameEndSound,
  playMoveSound,
  setSoundMuted,
} from '../utils/sound';
import type { BotOpponent, ChessMatchRecord, PlayerProfile } from '../types/chess';

interface BotArenaProps {
  profile: PlayerProfile | null;
  onSaveBotMatch: (match: {
    mode: 'bot';
    timeControl: string;
    whiteId: string;
    whiteName: string;
    whiteElo: number;
    blackId: string;
    blackName: string;
    blackElo: number;
    winner: 'white' | 'black' | 'draw';
    reason: string;
    pgn: string;
    movesSan: string[];
    evals: number[];
    accuracyWhite: number;
    accuracyBlack: number;
    eloDeltaWhite: number;
    eloDeltaBlack: number;
    myColor: 'w' | 'b';
    beatMasterBot: boolean;
  }) => Promise<ChessMatchRecord | null>;
  onOpenAnalysis: (match: ChessMatchRecord) => void;
}

export function BotArena({ profile, onSaveBotMatch, onOpenAnalysis }: BotArenaProps) {
  const [selectedBot, setSelectedBot] = useState<BotOpponent>(BOT_OPPONENTS[1]);
  const [useCustomDifficulty, setUseCustomDifficulty] = useState(false);
  const [customElo, setCustomElo] = useState(1250);
  const [playerSidePref, setPlayerSidePref] = useState<'w' | 'b' | 'random'>('w');
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [status, setStatus] = useState<'setup' | 'playing' | 'ended'>('setup');
  const [fen, setFen] = useState(new Chess().fen());
  const [movesSan, setMovesSan] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [resultInfo, setResultInfo] = useState<{
    winner: 'white' | 'black' | 'draw';
    reason: string;
    savedRecord: ChessMatchRecord | null;
  } | null>(null);
  const [muted, setMutedState] = useState(isSoundMuted());

  const chessRef = useRef(new Chess());
  const botTimerRef = useRef<number | null>(null);

  const effectiveBot = useMemo(() => {
    if (!useCustomDifficulty) return selectedBot;
    const depth = customElo < 900 ? 1 : customElo < 1600 ? 2 : 3;
    const blunderRate =
      customElo < 800
        ? 0.45
        : customElo < 1150
          ? 0.22
          : customElo < 1500
            ? 0.08
            : customElo < 1850
              ? 0.02
              : 0;
    return {
      ...selectedBot,
      id: `bot_custom_${customElo}`,
      name: `Bot Kustom (${customElo})`,
      title: 'Kustom',
      elo: customElo,
      depth,
      blunderRate,
    };
  }, [useCustomDifficulty, selectedBot, customElo]);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  async function concludeGame(winner: 'white' | 'black' | 'draw', reason: string) {
    setStatus('ended');
    setBotThinking(false);
    const chess = chessRef.current;
    const history = chess.history();
    const pgn = chess.pgn();
    const myWon =
      (winner === 'white' && playerColor === 'w') ||
      (winner === 'black' && playerColor === 'b');
    playGameEndSound(myWon);

    const analysis = analyzeFullGame(history);
    const playerName = profile?.displayName || 'Pemain Tamu';
    const playerUid = profile?.uid || 'guest';
    const playerElo = profile?.elo || 1200;

    // Bot games adjust ELO softly (half-weight) when signed in so users can progress
    const scoreWhite = winner === 'white' ? 1 : winner === 'draw' ? 0.5 : 0;
    const rawWhiteDelta =
      playerColor === 'w'
        ? Math.round(computeClientEloDelta(playerElo, effectiveBot.elo, scoreWhite) * 0.5)
        : -Math.round(computeClientEloDelta(playerElo, effectiveBot.elo, 1 - scoreWhite) * 0.5);

    const whiteId = playerColor === 'w' ? playerUid : effectiveBot.id;
    const blackId = playerColor === 'b' ? playerUid : effectiveBot.id;
    const whiteName = playerColor === 'w' ? playerName : effectiveBot.name;
    const blackName = playerColor === 'b' ? playerName : effectiveBot.name;
    const whiteElo = playerColor === 'w' ? playerElo : effectiveBot.elo;
    const blackElo = playerColor === 'b' ? playerElo : effectiveBot.elo;

    const localFallback: ChessMatchRecord = {
      matchId: `bot_${Date.now()}`,
      ownerId: playerUid,
      mode: 'bot',
      timeControl: 'Tanpa Batas',
      whiteId,
      whiteName,
      whiteElo,
      blackId,
      blackName,
      blackElo,
      winner,
      reason,
      pgn,
      movesSan: history,
      evals: analysis.evalCurve,
      accuracyWhite: analysis.accuracyWhite,
      accuracyBlack: analysis.accuracyBlack,
      eloDeltaWhite: rawWhiteDelta,
      eloDeltaBlack: -rawWhiteDelta,
      participantIds: [playerUid],
      isPublic: true,
    };

    let savedRecord: ChessMatchRecord | null = localFallback;
    if (profile && history.length > 0) {
      const persisted = await onSaveBotMatch({
        mode: 'bot',
        timeControl: 'Tanpa Batas',
        whiteId,
        whiteName,
        whiteElo,
        blackId,
        blackName,
        blackElo,
        winner,
        reason,
        pgn,
        movesSan: history,
        evals: analysis.evalCurve,
        accuracyWhite: analysis.accuracyWhite,
        accuracyBlack: analysis.accuracyBlack,
        eloDeltaWhite: rawWhiteDelta,
        eloDeltaBlack: -rawWhiteDelta,
        myColor: playerColor,
        beatMasterBot: myWon && effectiveBot.elo >= 1800,
      });
      if (persisted) savedRecord = persisted;
    }

    setResultInfo({ winner, reason, savedRecord });
  }

  function triggerBotTurn() {
    const chess = chessRef.current;
    if (chess.isGameOver()) return;
    setBotThinking(true);

    botTimerRef.current = window.setTimeout(() => {
      const best = findBestMove(
        chess.fen(),
        effectiveBot.depth,
        effectiveBot.blunderRate,
        effectiveBot.elo >= 1400
      );
      if (!best) {
        setBotThinking(false);
        return;
      }
      const move = chess.move(best.move);
      setFen(chess.fen());
      setMovesSan(chess.history());
      setLastMove({ from: move.from, to: move.to });
      setBotThinking(false);

      if (chess.inCheck()) playCheckSound();
      else if (move.captured) playCaptureSound();
      else playMoveSound();

      if (chess.isCheckmate()) {
        const winner = chess.turn() === 'w' ? 'black' : 'white';
        void concludeGame(winner, 'Skakmat');
      } else if (chess.isStalemate()) {
        void concludeGame('draw', 'Pat (Stalemate)');
      } else if (chess.isThreefoldRepetition()) {
        void concludeGame('draw', 'Pengulangan posisi 3 kali');
      } else if (chess.isInsufficientMaterial()) {
        void concludeGame('draw', 'Materi tidak mencukupi');
      } else if (chess.isDraw()) {
        void concludeGame('draw', 'Seri');
      }
    }, 520);
  }

  function startMatch() {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    const resolvedColor: 'w' | 'b' =
      playerSidePref === 'random' ? (Math.random() >= 0.5 ? 'w' : 'b') : playerSidePref;
    chessRef.current = new Chess();
    setPlayerColor(resolvedColor);
    setFen(chessRef.current.fen());
    setMovesSan([]);
    setLastMove(null);
    setResultInfo(null);
    setStatus('playing');
    if (resolvedColor === 'b') {
      triggerBotTurn();
    }
  }

  function handlePlayerMove(from: string, to: string, promotion?: string): boolean {
    if (status !== 'playing' || botThinking) return false;
    const chess = chessRef.current;
    if (chess.turn() !== playerColor) return false;

    let move;
    try {
      move = chess.move({ from, to, promotion: promotion || 'q' });
    } catch {
      return false;
    }
    if (!move) return false;

    setFen(chess.fen());
    setMovesSan(chess.history());
    setLastMove({ from: move.from, to: move.to });

    if (chess.inCheck()) playCheckSound();
    else if (move.captured) playCaptureSound();
    else playMoveSound();

    if (chess.isCheckmate()) {
      const winner = chess.turn() === 'w' ? 'black' : 'white';
      void concludeGame(winner, 'Skakmat');
      return true;
    }
    if (chess.isStalemate()) {
      void concludeGame('draw', 'Pat (Stalemate)');
      return true;
    }
    if (chess.isDraw()) {
      void concludeGame('draw', 'Seri');
      return true;
    }

    triggerBotTurn();
    return true;
  }

  function handleTakeback() {
    if (status !== 'playing' || botThinking) return;
    const chess = chessRef.current;
    if (chess.history().length < 2) return;
    chess.undo();
    chess.undo();
    setFen(chess.fen());
    setMovesSan(chess.history());
    setLastMove(null);
  }

  const movePairs = useMemo(() => {
    const pairs: { num: number; w?: string; b?: string }[] = [];
    for (let i = 0; i < movesSan.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        w: movesSan[i],
        b: movesSan[i + 1],
      });
    }
    return pairs;
  }, [movesSan]);

  if (status === 'setup') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-white">
              Latih Strategi Melawan Bot
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Pilih karakter bot atau sesuaikan tingkat kesulitan ELO secara manual, lengkap
              dengan analisis pasca-pertandingan.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Bot Roster */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {BOT_OPPONENTS.map((bot) => {
              const active = !useCustomDifficulty && selectedBot.id === bot.id;
              return (
                <button
                  key={bot.id}
                  type="button"
                  onClick={() => {
                    setUseCustomDifficulty(false);
                    setSelectedBot(bot);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-start gap-4 ${
                    active
                      ? 'bg-emerald-950/35 border-emerald-500'
                      : 'bg-[#161B22] border-white/10 hover:border-white/25'
                  }`}
                >
                  <img
                    src={bot.avatar}
                    alt={bot.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover border border-white/10 shrink-0 bg-[#0E1116]"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate">{bot.name}</span>
                      <span className="text-xs font-mono text-emerald-400 tabular-nums shrink-0">
                        {bot.elo}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {bot.title} · {bot.style}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                      {bot.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Difficulty Customizer & Match Setup */}
          <div className="lg:col-span-4 bg-[#161B22] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>Pengaturan Pertandingan</span>
              </div>

              <div className="space-y-2.5 pt-1 border-t border-white/10">
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>Gunakan Kesulitan Kustom</span>
                  <input
                    type="checkbox"
                    checked={useCustomDifficulty}
                    onChange={(e) => setUseCustomDifficulty(e.target.checked)}
                    className="accent-emerald-500 w-4 h-4"
                  />
                </label>

                {useCustomDifficulty && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Target ELO Bot</span>
                      <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                        {customElo}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={500}
                      max={2300}
                      step={50}
                      value={customElo}
                      onChange={(e) => setCustomElo(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                    <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                      <span>500</span>
                      <span>1400</span>
                      <span>2300</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-xs text-slate-400">Pilih Warna Bidak</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'w' as const, label: 'Putih' },
                    { id: 'b' as const, label: 'Hitam' },
                    { id: 'random' as const, label: 'Acak' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPlayerSidePref(opt.id)}
                      className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        playerSidePref === opt.id
                          ? 'bg-emerald-600/20 border-emerald-500 text-white'
                          : 'bg-[#0E1116] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startMatch}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Mulai Melawan {effectiveBot.name}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        {/* Top Bot Bar */}
        <div className="w-full max-w-[580px] flex items-center justify-between gap-4 bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-3">
            <img
              src={effectiveBot.avatar}
              alt={effectiveBot.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-white/10"
            />
            <div>
              <div className="text-sm font-semibold text-white">{effectiveBot.name}</div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                {effectiveBot.elo} ELO {botThinking ? '· Sedang menghitung...' : ''}
              </div>
            </div>
          </div>
          <span className="text-xs text-slate-400">{effectiveBot.title}</span>
        </div>

        <ChessBoard
          fen={fen}
          orientation={playerColor}
          interactive={status === 'playing' && !botThinking}
          allowedColor={playerColor}
          lastMove={lastMove}
          onMove={handlePlayerMove}
        />

        {/* Bottom Player Bar */}
        <div className="w-full max-w-[580px] flex items-center justify-between gap-4 bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5">
          <div>
            <div className="text-sm font-semibold text-white">
              {profile?.displayName || 'Pemain Tamu'}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {profile?.elo || 1200} ELO ·{' '}
              {status === 'playing' && !botThinking ? 'Giliran Anda' : 'Selesai'}
            </div>
          </div>
          <span className="text-xs text-slate-400">
            Bidak {playerColor === 'w' ? 'Putih' : 'Hitam'}
          </span>
        </div>
      </div>

      {/* Side Controls & Results */}
      <div className="lg:col-span-5 space-y-4">
        {status === 'ended' && resultInfo && (
          <div className="bg-[#161B22] border border-emerald-500/40 rounded-xl p-5 space-y-3">
            <h3 className="text-lg font-semibold text-white">
              {resultInfo.winner === 'draw'
                ? 'Pertandingan Seri'
                : (resultInfo.winner === 'white' && playerColor === 'w') ||
                    (resultInfo.winner === 'black' && playerColor === 'b')
                  ? 'Anda Menang!'
                  : `${effectiveBot.name} Menang`}
            </h3>
            <p className="text-xs text-slate-300">
              Hasil akhir: {resultInfo.reason}
              {resultInfo.savedRecord && profile
                ? ` · Akurasi Anda: ${(playerColor === 'w'
                    ? resultInfo.savedRecord.accuracyWhite
                    : resultInfo.savedRecord.accuracyBlack
                  ).toFixed(1)}%`
                : ''}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {resultInfo.savedRecord && movesSan.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenAnalysis(resultInfo.savedRecord!)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4" />
                  Analisis Langkah Lengkap
                </button>
              )}
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2 rounded-lg bg-[#212832] hover:bg-[#2C3544] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Main Lagi
              </button>
              <button
                type="button"
                onClick={() => setStatus('setup')}
                className="px-4 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Ganti Bot
              </button>
            </div>
          </div>
        )}

        <div className="bg-[#161B22] border border-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTakeback}
              disabled={status !== 'playing' || movesSan.length < 2 || botThinking}
              className="px-3 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Mundur
            </button>
            <button
              type="button"
              onClick={() => setPlayerColor((c) => (c === 'w' ? 'b' : 'w'))}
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

          <div className="flex items-center gap-2">
            {status === 'playing' && (
              <button
                type="button"
                onClick={() =>
                  void concludeGame(
                    playerColor === 'w' ? 'black' : 'white',
                    'Pemain menyerah'
                  )
                }
                className="px-3 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/30 text-xs text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                Menyerah
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatus('setup')}
              className="px-3 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-xs text-slate-300 cursor-pointer"
            >
              Ubah Lawan
            </button>
          </div>
        </div>

        <div className="bg-[#161B22] border border-white/10 rounded-xl p-4">
          <h3 className="text-xs font-medium text-slate-400 mb-3">Catatan Langkah</h3>
          <div className="max-h-72 overflow-y-auto chess-scroll space-y-1 text-xs font-mono">
            {movePairs.length === 0 ? (
              <p className="text-slate-500 font-sans">
                Lakukan langkah pertama pada papan di sebelah kiri.
              </p>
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
      </div>
    </div>
  );
}
