import React, { useMemo, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { ChessPieceSvg } from './ChessPieces';

interface ChessBoardProps {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: Color | 'both';
  lastMove?: { from: string; to: string } | null;
  highlightArrow?: { from: string; to: string; color?: string } | null;
  hintSquare?: string | null;
  onMove: (from: string, to: string, promotion?: string) => boolean | void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToCoords(sq: string, orientation: 'w' | 'b'): { x: number; y: number } | null {
  if (sq.length !== 2) return null;
  const fIdx = FILES.indexOf(sq[0]);
  const rIdx = RANKS.indexOf(sq[1]);
  if (fIdx === -1 || rIdx === -1) return null;
  const col = orientation === 'w' ? fIdx : 7 - fIdx;
  const row = orientation === 'w' ? rIdx : 7 - rIdx;
  return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
}

export function ChessBoard({
  fen,
  orientation = 'w',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  highlightArrow = null,
  hintSquare = null,
  onMove,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [dragFrom, setDragFrom] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string; color: Color } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    if (!selectedSquare || !interactive) return map;
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    for (const m of moves) {
      map.set(m.to, { capture: Boolean(m.captured), promotion: Boolean(m.promotion) });
    }
    return map;
  }, [chess, selectedSquare, interactive]);

  const boardMatrix = chess.board();
  const inCheck = chess.inCheck();
  const turn = chess.turn();

  const displayRows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const displayCols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  function canControlPiece(pieceColor: Color): boolean {
    if (!interactive) return false;
    if (pieceColor !== turn) return false;
    if (allowedColor !== 'both' && pieceColor !== allowedColor) return false;
    return true;
  }

  function attemptMove(from: Square, to: Square) {
    const moves = chess.moves({ square: from, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return false;

    if (matching.some((m) => Boolean(m.promotion))) {
      setPendingPromotion({ from, to, color: chess.turn() });
      setSelectedSquare(null);
      return true;
    }

    onMove(from, to);
    setSelectedSquare(null);
    return true;
  }

  function handleSquareClick(sq: Square) {
    if (!interactive) return;
    const piece = chess.get(sq);

    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }
      if (legalTargets.has(sq)) {
        attemptMove(selectedSquare, sq);
        return;
      }
    }

    if (piece && canControlPiece(piece.color)) {
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  }

  function handleDragStart(e: React.DragEvent, sq: Square) {
    const piece = chess.get(sq);
    if (!piece || !canControlPiece(piece.color)) {
      e.preventDefault();
      return;
    }
    setDragFrom(sq);
    setSelectedSquare(sq);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', sq);
  }

  function handleDrop(e: React.DragEvent, targetSq: Square) {
    e.preventDefault();
    const fromSq = (dragFrom || e.dataTransfer.getData('text/plain')) as Square;
    setDragFrom(null);
    if (!fromSq || fromSq === targetSq || !interactive) return;
    attemptMove(fromSq, targetSq);
  }

  const arrowCoords = useMemo(() => {
    if (!highlightArrow) return null;
    const start = squareToCoords(highlightArrow.from, orientation);
    const end = squareToCoords(highlightArrow.to, orientation);
    if (!start || !end) return null;
    return { start, end, color: highlightArrow.color || '#10B981' };
  }, [highlightArrow, orientation]);

  return (
    <div className="relative w-full aspect-square max-w-[580px] select-none rounded-lg overflow-hidden border border-white/10 shadow-2xl bg-[#161B22]">
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {displayRows.map((rIdx, visualRow) =>
          displayCols.map((cIdx, visualCol) => {
            const sqName = `${FILES[cIdx]}${RANKS[rIdx]}` as Square;
            const isLight = (rIdx + cIdx) % 2 === 0;
            const piece = boardMatrix[rIdx][cIdx];
            const isSelected = selectedSquare === sqName;
            const isLastMove = lastMove?.from === sqName || lastMove?.to === sqName;
            const isHint = hintSquare === sqName;
            const targetInfo = legalTargets.get(sqName);
            const isKingInCheck = inCheck && piece?.type === 'k' && piece.color === turn;

            let bgClass = isLight ? 'bg-[#E5DEC9]' : 'bg-[#4E6D5A]';
            if (isSelected) {
              bgClass = isLight ? 'bg-[#F0D97D]' : 'bg-[#B9A445]';
            } else if (isLastMove) {
              bgClass = isLight ? 'bg-[#DCE3A6]' : 'bg-[#6F8F5C]';
            } else if (isHint) {
              bgClass = isLight ? 'bg-[#9DE6C7]' : 'bg-[#1D7F5F]';
            }

            return (
              <button
                key={sqName}
                type="button"
                aria-label={`Petak ${sqName}`}
                onClick={() => handleSquareClick(sqName)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, sqName)}
                className={`relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 transition-colors duration-100 ${bgClass} ${
                  interactive ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {isKingInCheck && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(220,38,38,0.35) 55%, transparent 78%)',
                    }}
                  />
                )}

                {/* Rank coordinate on left edge */}
                {visualCol === 0 && (
                  <span
                    className={`absolute top-0.5 left-1 text-[10px] font-mono font-semibold leading-none pointer-events-none ${
                      isLight ? 'text-[#4E6D5A]' : 'text-[#E5DEC9]/90'
                    }`}
                  >
                    {RANKS[rIdx]}
                  </span>
                )}

                {/* File coordinate on bottom edge */}
                {visualRow === 7 && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[10px] font-mono font-semibold leading-none pointer-events-none ${
                      isLight ? 'text-[#4E6D5A]' : 'text-[#E5DEC9]/90'
                    }`}
                  >
                    {FILES[cIdx]}
                  </span>
                )}

                {/* Chess Piece */}
                {piece && (
                  <div
                    draggable={canControlPiece(piece.color)}
                    onDragStart={(e) => handleDragStart(e, sqName)}
                    className="w-[86%] h-[86%] z-10 transition-transform duration-150 hover:scale-[1.03]"
                  >
                    <ChessPieceSvg type={piece.type} color={piece.color} />
                  </div>
                )}

                {/* Legal move indicator */}
                {targetInfo && !targetInfo.capture && (
                  <span className="w-[28%] h-[28%] rounded-full bg-black/25 pointer-events-none z-20" />
                )}
                {targetInfo && targetInfo.capture && (
                  <span className="absolute inset-[6%] rounded-full border-[4px] border-black/30 pointer-events-none z-20" />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Best move / Hint SVG arrow overlay */}
      {arrowCoords && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none z-30"
        >
          <defs>
            <marker
              id="best-move-arrowhead"
              markerWidth="3.5"
              markerHeight="3.5"
              refX="2.3"
              refY="1.75"
              orient="auto"
            >
              <polygon points="0 0, 3.5 1.75, 0 3.5" fill={arrowCoords.color} />
            </marker>
          </defs>
          <line
            x1={arrowCoords.start.x}
            y1={arrowCoords.start.y}
            x2={arrowCoords.end.x}
            y2={arrowCoords.end.y}
            stroke={arrowCoords.color}
            strokeWidth="2.1"
            strokeOpacity="0.88"
            strokeLinecap="round"
            markerEnd="url(#best-move-arrowhead)"
          />
        </svg>
      )}

      {/* Pawn Promotion Overlay */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-[#161B22] border border-white/15 rounded-xl p-4 shadow-2xl">
            <p className="text-xs font-medium text-slate-300 mb-3 text-center">
              Pilih Perwira Promosi
            </p>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    onMove(pendingPromotion.from, pendingPromotion.to, p);
                    setPendingPromotion(null);
                  }}
                  className="w-14 h-14 rounded-lg bg-[#212832] hover:bg-emerald-600/30 border border-white/10 hover:border-emerald-400 p-2 transition-colors cursor-pointer"
                >
                  <ChessPieceSvg type={p} color={pendingPromotion.color} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
