import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCw,
  ArrowLeft,
  Lightbulb,
} from 'lucide-react';
import { ChessBoard } from './ChessBoard';
import { analyzeFullGame } from '../engine/chessAI';
import type { ChessMatchRecord, MoveAnalysis, MoveClassification } from '../types/chess';

interface AnalysisViewProps {
  match: ChessMatchRecord;
  onClose: () => void;
}

const CLASSIFICATION_META: Record<
  MoveClassification,
  { label: string; textClass: string; symbol: string }
> = {
  best: { label: 'Terbaik', textClass: 'text-emerald-400', symbol: '★' },
  excellent: { label: 'Sangat Baik', textClass: 'text-teal-300', symbol: '!' },
  good: { label: 'Baik', textClass: 'text-slate-300', symbol: '' },
  inaccuracy: { label: 'Kurang Tepat', textClass: 'text-amber-300', symbol: '?!' },
  mistake: { label: 'Kesalahan', textClass: 'text-orange-400', symbol: '?' },
  blunder: { label: 'Blunder', textClass: 'text-rose-400', symbol: '??' },
};

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function AnalysisView({ match, onClose }: AnalysisViewProps) {
  const analysis = useMemo(() => analyzeFullGame(match.movesSan), [match.movesSan]);
  const [plyIndex, setPlyIndex] = useState<number>(analysis.moves.length);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    if (plyIndex >= analysis.moves.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPlyIndex((p) => Math.min(analysis.moves.length, p + 1));
    }, 850);
    return () => window.clearTimeout(timer);
  }, [isPlaying, plyIndex, analysis.moves.length]);

  const currentMove: MoveAnalysis | null =
    plyIndex > 0 ? analysis.moves[plyIndex - 1] || null : null;
  const currentFen = currentMove ? currentMove.fenAfter : START_FEN;
  const currentEval = currentMove ? currentMove.evalAfter : 0;

  // Eval bar percentage for White (clamped -10..+10 pawns)
  const clampedEval = Math.max(-10, Math.min(10, currentEval));
  const whitePct = 50 + (clampedEval / 10) * 46;

  // Show engine best move arrow when reviewing an inaccuracy/mistake/blunder
  const bestArrow =
    currentMove &&
    currentMove.bestMoveFrom &&
    currentMove.bestMoveTo &&
    (currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'blunder')
      ? {
          from: currentMove.bestMoveFrom,
          to: currentMove.bestMoveTo,
          color: '#10B981',
        }
      : null;

  // Build SVG evaluation chart points
  const chartPoints = useMemo(() => {
    const curve = analysis.evalCurve;
    if (curve.length <= 1) return '';
    return curve
      .map((val, idx) => {
        const x = (idx / Math.max(1, curve.length - 1)) * 100;
        const clamped = Math.max(-8, Math.min(8, val));
        const y = 50 - (clamped / 8) * 45;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [analysis.evalCurve]);

  // Group moves into White/Black pairs
  const movePairs = useMemo(() => {
    const rows: { moveNumber: number; white?: MoveAnalysis; black?: MoveAnalysis }[] = [];
    for (let i = 0; i < analysis.moves.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: analysis.moves[i],
        black: analysis.moves[i + 1],
      });
    }
    return rows;
  }, [analysis.moves]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161B22] hover:bg-[#1E242D] border border-white/10 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div>
            <h2 className="text-xl font-semibold text-white">Analisis Pertandingan Lengkap</h2>
            <p className="text-xs text-slate-400">
              {match.whiteName} ({match.whiteElo}) vs {match.blackName} ({match.blackElo}) ·{' '}
              {match.timeControl} · {match.reason}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161B22] hover:bg-[#1E242D] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Putar Papan
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Eval Bar + Chess Board + Replay Controls */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex gap-3 items-stretch">
            {/* Vertical Eval Bar */}
            <div className="w-7 rounded-md overflow-hidden border border-white/10 bg-[#1B2028] flex flex-col justify-between relative shrink-0">
              <div
                className="w-full bg-[#E5DEC9] transition-all duration-300"
                style={{
                  height: `${orientation === 'w' ? 100 - whitePct : whitePct}%`,
                  backgroundColor: orientation === 'w' ? '#1B2028' : '#E5DEC9',
                }}
              />
              <div
                className="w-full transition-all duration-300 flex-1"
                style={{
                  backgroundColor: orientation === 'w' ? '#E5DEC9' : '#1B2028',
                }}
              />
              <span className="absolute inset-x-0 top-1.5 text-center text-[9px] font-mono font-semibold text-slate-400 tabular-nums">
                {currentEval > 0 ? `+${currentEval.toFixed(1)}` : currentEval.toFixed(1)}
              </span>
            </div>

            <div className="flex-1 flex justify-center">
              <ChessBoard
                fen={currentFen}
                orientation={orientation}
                interactive={false}
                lastMove={
                  currentMove ? { from: currentMove.from, to: currentMove.to } : null
                }
                highlightArrow={bestArrow}
                onMove={() => {}}
              />
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-between gap-2 bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5">
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              Langkah {plyIndex} / {analysis.moves.length}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Langkah pertama"
                onClick={() => {
                  setIsPlaying(false);
                  setPlyIndex(0);
                }}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Langkah sebelumnya"
                onClick={() => {
                  setIsPlaying(false);
                  setPlyIndex((p) => Math.max(0, p - 1));
                }}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'Jeda putar ulang' : 'Putar otomatis'}
                onClick={() => {
                  if (plyIndex >= analysis.moves.length) setPlyIndex(0);
                  setIsPlaying((p) => !p);
                }}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Jeda' : 'Putar'}
              </button>
              <button
                type="button"
                aria-label="Langkah berikutnya"
                onClick={() => {
                  setIsPlaying(false);
                  setPlyIndex((p) => Math.min(analysis.moves.length, p + 1));
                }}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Langkah terakhir"
                onClick={() => {
                  setIsPlaying(false);
                  setPlyIndex(analysis.moves.length);
                }}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Accuracy Summary, Evaluation Graph, Move Classification & Move List */}
        <div className="lg:col-span-5 space-y-4">
          {/* Accuracy Comparison */}
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <span className="text-xs text-slate-400">Putih · {match.whiteName}</span>
                <div className="text-2xl font-mono font-semibold text-white tabular-nums">
                  {analysis.accuracyWhite.toFixed(1)}%
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  Terbaik {analysis.summaryWhite.best} · Blunder {analysis.summaryWhite.blunder}
                </div>
              </div>
              <div className="space-y-1 text-right">
                <span className="text-xs text-slate-400">Hitam · {match.blackName}</span>
                <div className="text-2xl font-mono font-semibold text-white tabular-nums">
                  {analysis.accuracyBlack.toFixed(1)}%
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  Terbaik {analysis.summaryBlack.best} · Blunder {analysis.summaryBlack.blunder}
                </div>
              </div>
            </div>

            {/* Interactive SVG Evaluation Curve */}
            <div className="pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Grafik Keunggulan Posisi</span>
                <span className="font-mono tabular-nums">
                  {currentEval >= 0 ? `Putih +${currentEval.toFixed(2)}` : `Hitam ${currentEval.toFixed(2)}`}
                </span>
              </div>
              <div className="relative h-24 w-full bg-[#0E1116] rounded-lg border border-white/10 overflow-hidden">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                  <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.15)" strokeWidth="0.6" />
                  {chartPoints && (
                    <polyline
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="1.6"
                      points={chartPoints}
                    />
                  )}
                  {analysis.evalCurve.length > 1 && (
                    <line
                      x1={(plyIndex / (analysis.evalCurve.length - 1)) * 100}
                      y1="0"
                      x2={(plyIndex / (analysis.evalCurve.length - 1)) * 100}
                      y2="100"
                      stroke="#D4A359"
                      strokeWidth="1"
                    />
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Current Move Feedback */}
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-4">
            {currentMove ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono font-semibold text-white">
                    {currentMove.moveNumber}.
                    {currentMove.color === 'b' ? '.. ' : ' '}
                    {currentMove.san}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      CLASSIFICATION_META[currentMove.classification].textClass
                    }`}
                  >
                    {CLASSIFICATION_META[currentMove.classification].label}{' '}
                    {CLASSIFICATION_META[currentMove.classification].symbol}
                  </span>
                </div>
                {bestArrow && currentMove.bestMoveSan && (
                  <div className="flex items-center gap-2 text-xs text-emerald-300 pt-1">
                    <Lightbulb className="w-4 h-4 shrink-0" />
                    <span>
                      Rekomendasi langkah terbaik:{' '}
                      <strong className="font-mono">{currentMove.bestMoveSan}</strong> (selisih{' '}
                      {(currentMove.cpLoss / 100).toFixed(2)} pion)
                    </span>
                  </div>
                )}
                {!bestArrow && (
                  <p className="text-xs text-slate-400">
                    Langkah solid menjaga keseimbangan dan inisiatif posisi.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Posisi awal pertandingan. Pilih langkah di daftar untuk meninjau evaluasi.
              </p>
            )}
          </div>

          {/* Full Move-by-Move Ledger */}
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-4">
            <h3 className="text-xs font-medium text-slate-400 mb-3">
              Daftar Langkah Lengkap (Awal hingga Akhir)
            </h3>
            <div className="max-h-72 overflow-y-auto chess-scroll space-y-1 pr-1">
              {movePairs.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada langkah tercatat.</p>
              ) : (
                movePairs.map((pair) => (
                  <div
                    key={pair.moveNumber}
                    className="grid grid-cols-12 items-center gap-1 text-xs font-mono"
                  >
                    <span className="col-span-2 text-slate-500 tabular-nums">
                      {pair.moveNumber}.
                    </span>
                    {pair.white && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setPlyIndex(pair.white!.ply);
                        }}
                        className={`col-span-5 text-left px-2 py-1.5 rounded flex items-center justify-between transition-colors cursor-pointer ${
                          plyIndex === pair.white.ply
                            ? 'bg-emerald-600/25 text-white border border-emerald-500/40'
                            : 'hover:bg-white/5 text-slate-200'
                        }`}
                      >
                        <span>{pair.white.san}</span>
                        <span className={CLASSIFICATION_META[pair.white.classification].textClass}>
                          {CLASSIFICATION_META[pair.white.classification].symbol}
                        </span>
                      </button>
                    )}
                    {pair.black ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setPlyIndex(pair.black!.ply);
                        }}
                        className={`col-span-5 text-left px-2 py-1.5 rounded flex items-center justify-between transition-colors cursor-pointer ${
                          plyIndex === pair.black.ply
                            ? 'bg-emerald-600/25 text-white border border-emerald-500/40'
                            : 'hover:bg-white/5 text-slate-200'
                        }`}
                      >
                        <span>{pair.black.san}</span>
                        <span className={CLASSIFICATION_META[pair.black.classification].textClass}>
                          {CLASSIFICATION_META[pair.black.classification].symbol}
                        </span>
                      </button>
                    ) : (
                      <span className="col-span-5" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
