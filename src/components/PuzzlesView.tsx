import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { Calendar, CheckCircle2, HelpCircle, RotateCcw, ArrowRight, Flame } from 'lucide-react';
import { ChessBoard } from './ChessBoard';
import { PLAYABLE_PUZZLES, getDailyPuzzle, getTodayDateKey } from '../data/puzzles';
import { playCaptureSound, playCheckSound, playGameEndSound, playMoveSound } from '../utils/sound';
import type { ChessPuzzle, PlayerProfile, PuzzleDifficulty, PuzzleProgressRecord } from '../types/chess';

interface PuzzlesViewProps {
  profile: PlayerProfile | null;
  puzzleProgress: PuzzleProgressRecord | null;
  onPuzzleSolved: (
    puzzleId: string,
    rating: number,
    dailyDateKey: string | null,
    solvedCleanly: boolean
  ) => Promise<void>;
}

const DIFFICULTY_FILTERS: { id: 'semua' | PuzzleDifficulty; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'mudah', label: 'Mudah (800-1100)' },
  { id: 'menengah', label: 'Menengah (1200-1500)' },
  { id: 'sulit', label: 'Sulit (1600-1900)' },
  { id: 'master', label: 'Master (2000+)' },
];

export function PuzzlesView({ profile, puzzleProgress, onPuzzleSolved }: PuzzlesViewProps) {
  const todayKey = getTodayDateKey();
  const dailyPuzzle = useMemo(() => getDailyPuzzle(todayKey), [todayKey]);

  const [filter, setFilter] = useState<'semua' | PuzzleDifficulty>('semua');
  const [activePuzzle, setActivePuzzle] = useState<ChessPuzzle>(dailyPuzzle);
  const [isDailyMode, setIsDailyMode] = useState(true);

  const [fen, setFen] = useState(activePuzzle.fen);
  const [stepIndex, setStepIndex] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [madeMistake, setMadeMistake] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'idle' | 'wrong' | 'solved'; text: string }>({
    type: 'idle',
    text: '',
  });

  const filteredPuzzles = useMemo(() => {
    if (filter === 'semua') return PLAYABLE_PUZZLES;
    return PLAYABLE_PUZZLES.filter((p) => p.difficulty === filter);
  }, [filter]);

  function loadPuzzle(puzzle: ChessPuzzle, daily: boolean) {
    setActivePuzzle(puzzle);
    setIsDailyMode(daily);
    setFen(puzzle.fen);
    setStepIndex(0);
    setLastMove(null);
    setHintShown(false);
    setMadeMistake(false);
    setFeedback({ type: 'idle', text: '' });
  }

  useEffect(() => {
    loadPuzzle(dailyPuzzle, true);
  }, [dailyPuzzle]);

  const playerSide: Color = useMemo(() => {
    try {
      return new Chess(activePuzzle.fen).turn();
    } catch {
      return 'w';
    }
  }, [activePuzzle.fen]);

  const hintSquare = hintShown
    ? activePuzzle.solution[stepIndex]?.slice(0, 2) || null
    : null;

  function handlePuzzleMove(from: string, to: string, promotion?: string): boolean {
    if (feedback.type === 'solved') return false;
    const expectedUci = activePuzzle.solution[stepIndex];
    if (!expectedUci) return false;

    const chess = new Chess(fen);
    let move;
    try {
      move = chess.move({ from, to, promotion: promotion || 'q' });
    } catch {
      return false;
    }
    if (!move) return false;

    const playedUci = `${move.from}${move.to}${move.promotion || ''}`;
    if (playedUci !== expectedUci && `${move.from}${move.to}` !== expectedUci) {
      setMadeMistake(true);
      setFeedback({
        type: 'wrong',
        text: 'Kurang tepat. Coba periksa kembali ancaman taktis atau gunakan petunjuk.',
      });
      return false;
    }

    // Correct move!
    setFen(chess.fen());
    setLastMove({ from: move.from, to: move.to });
    setHintShown(false);
    setFeedback({ type: 'idle', text: '' });

    if (chess.inCheck()) playCheckSound();
    else if (move.captured) playCaptureSound();
    else playMoveSound();

    const nextStep = stepIndex + 1;
    if (nextStep >= activePuzzle.solution.length) {
      setStepIndex(nextStep);
      setFeedback({
        type: 'solved',
        text: activePuzzle.explanation,
      });
      playGameEndSound(true);
      if (profile) {
        void onPuzzleSolved(
          activePuzzle.id,
          activePuzzle.rating,
          isDailyMode ? todayKey : null,
          !madeMistake
        );
      }
      return true;
    }

    // Play forced opponent reply automatically
    setStepIndex(nextStep);
    window.setTimeout(() => {
      const replyUci = activePuzzle.solution[nextStep];
      if (!replyUci) return;
      const replyChess = new Chess(chess.fen());
      const replyMove = replyChess.move({
        from: replyUci.slice(0, 2),
        to: replyUci.slice(2, 4),
        promotion: replyUci.length > 4 ? replyUci[4] : undefined,
      });
      if (replyMove) {
        setFen(replyChess.fen());
        setLastMove({ from: replyMove.from, to: replyMove.to });
        setStepIndex(nextStep + 1);
        playMoveSound();
      }
    }, 360);

    return true;
  }

  const dailyCompleted = Boolean(puzzleProgress?.dailySolvedDates.includes(todayKey));
  const solvedSet = new Set(puzzleProgress?.solvedPuzzleIds || []);

  function goToNextPuzzle() {
    const idx = filteredPuzzles.findIndex((p) => p.id === activePuzzle.id);
    const next = filteredPuzzles[(idx + 1) % filteredPuzzles.length] || PLAYABLE_PUZZLES[0];
    loadPuzzle(next, false);
  }

  return (
    <div className="space-y-6">
      {/* Header & Daily Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            Teka-Teki Taktis Harian
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Asah ketajaman kalkulasi dengan teka-teki harian dan latihan bertingkat dari level
            Pemula hingga Master.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-slate-400 block">Rating Puzzle</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {profile?.puzzleRating ?? 1200}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Streak</span>
            <span className="font-mono font-semibold text-amber-400 inline-flex items-center gap-1 tabular-nums">
              <Flame className="w-4 h-4" />
              {profile?.puzzleStreak ?? 0}
            </span>
          </div>
          <button
            type="button"
            onClick={() => loadPuzzle(dailyPuzzle, true)}
            className={`px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              isDailyMode
                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                : 'bg-[#161B22] border-white/10 text-slate-200 hover:border-white/25'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Puzzle Harian {dailyCompleted ? '(Selesai)' : ''}
          </button>
        </div>
      </div>

      {/* Difficulty Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#161B22] border border-white/10 rounded-xl w-fit">
        {DIFFICULTY_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setFilter(item.id);
              const list =
                item.id === 'semua'
                  ? PLAYABLE_PUZZLES
                  : PLAYABLE_PUZZLES.filter((p) => p.difficulty === item.id);
              if (list.length > 0) loadPuzzle(list[0], false);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              filter === item.id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Puzzle Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col items-center gap-3">
          <div className="w-full max-w-[580px] flex items-center justify-between bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5 text-xs">
            <span className="font-medium text-white">
              {playerSide === 'w' ? 'Giliran Putih Melangkah' : 'Giliran Hitam Melangkah'}
            </span>
            <span className="font-mono text-slate-400 tabular-nums">
              Rating {activePuzzle.rating} · {activePuzzle.theme}
            </span>
          </div>

          <ChessBoard
            fen={fen}
            orientation={playerSide}
            interactive={feedback.type !== 'solved'}
            allowedColor={playerSide}
            lastMove={lastMove}
            hintSquare={hintSquare}
            onMove={handlePuzzleMove}
          />
        </div>

        {/* Right: Puzzle Info, Hint, Feedback & Catalog */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <div className="text-xs text-emerald-400 font-medium">
                {isDailyMode ? `Tantangan Harian · ${todayKey}` : `Tingkat ${activePuzzle.difficulty}`}
              </div>
              <h2 className="text-xl font-semibold text-white">{activePuzzle.title}</h2>
              <p className="text-xs text-slate-400">
                Tema: {activePuzzle.theme} · Target {Math.ceil(activePuzzle.solution.length / 2)}{' '}
                langkah utama
              </p>
            </div>

            {hintShown && (
              <div className="p-3.5 rounded-lg bg-[#0E1116] border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                Petunjuk: {activePuzzle.hint}
              </div>
            )}

            {feedback.type === 'wrong' && (
              <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200">
                {feedback.text}
              </div>
            )}

            {feedback.type === 'solved' && (
              <div className="p-4 rounded-lg bg-emerald-950/40 border border-emerald-500/40 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Tepat Sekali! Puzzle Terpecahkan</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{feedback.text}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setHintShown(true)}
                disabled={feedback.type === 'solved'}
                className="px-3.5 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Petunjuk
              </button>
              <button
                type="button"
                onClick={() => loadPuzzle(activePuzzle, isDailyMode)}
                className="px-3.5 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Ulangi
              </button>
              <button
                type="button"
                onClick={goToNextPuzzle}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
              >
                Puzzle Berikutnya
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Puzzle List */}
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-4">
            <h3 className="text-xs font-medium text-slate-400 mb-3">
              Daftar Puzzle ({filteredPuzzles.length})
            </h3>
            <div className="max-h-64 overflow-y-auto chess-scroll space-y-1.5 pr-1">
              {filteredPuzzles.map((pz) => {
                const isSolved = solvedSet.has(pz.id);
                const isActive = activePuzzle.id === pz.id;
                return (
                  <button
                    key={pz.id}
                    type="button"
                    onClick={() => loadPuzzle(pz, false)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600/20 border-emerald-500 text-white'
                        : 'bg-[#0E1116] border-white/10 hover:border-white/25 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{pz.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {pz.theme} · {pz.difficulty}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isSolved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      <span className="text-xs font-mono text-slate-300 tabular-nums">
                        {pz.rating}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
