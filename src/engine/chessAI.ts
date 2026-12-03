import { Chess, type Move, type PieceSymbol } from 'chess.js';
import type { BotOpponent, GameAnalysisResult, MoveAnalysis, MoveClassification } from '../types/chess';

export const BOT_OPPONENTS: BotOpponent[] = [
  {
    id: 'bot_arya',
    name: 'Arya Santoso',
    title: 'Pemula',
    elo: 650,
    depth: 1,
    blunderRate: 0.42,
    avatar: '/src/assets/images/bot_novice_1796287089845.jpg',
    description: 'Anggota klub santai yang sesekali melewatkan ancaman taktis. Cocok untuk pemanasan.',
    style: 'Santai & Terbuka',
  },
  {
    id: 'bot_nadia',
    name: 'Nadia Kusuma',
    title: 'Klub',
    elo: 1050,
    depth: 2,
    blunderRate: 0.2,
    avatar: '/src/assets/images/bot_novice_1796287089845.jpg',
    description: 'Menghukum perwira yang tidak terjaga dan gemar mengembangkan gajah ke petak aktif.',
    style: 'Solid & Praktis',
  },
  {
    id: 'bot_bima',
    name: 'Bima Pratama',
    title: 'Taktisi',
    elo: 1450,
    depth: 2,
    blunderRate: 0.06,
    avatar: '/src/assets/images/bot_tactician_1796287091279.jpg',
    description: 'Mengincar garpu kuda, tusukan, dan serangan langsung ke sayap raja.',
    style: 'Agresif & Taktis',
  },
  {
    id: 'bot_ratna',
    name: 'Ratna Wijaya',
    title: 'Master Nasional',
    elo: 1850,
    depth: 3,
    blunderRate: 0.015,
    avatar: '/src/assets/images/bot_tactician_1796287091279.jpg',
    description: 'Perhitungan tajam hingga 3 langkah dengan dominasi pusat dan struktur pion rapi.',
    style: 'Posisional Tajam',
  },
  {
    id: 'bot_seno',
    name: 'GM Seno Kartiko',
    title: 'Grandmaster',
    elo: 2250,
    depth: 3,
    blunderRate: 0,
    avatar: '/src/assets/images/bot_grandmaster_1796287090742.jpg',
    description: 'Mesin turnamen penuh dengan pencarian tangkapan lanjutan dan disiplin akhir permainan.',
    style: 'Presisi Turnamen',
  },
];

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0, rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function getPstBonus(type: PieceSymbol, color: 'w' | 'b', row: number, col: number): number {
  const r = color === 'w' ? row : 7 - row;
  switch (type) {
    case 'p': return PAWN_PST[r][col];
    case 'n': return KNIGHT_PST[r][col];
    case 'b': return BISHOP_PST[r][col];
    case 'r': return ROOK_PST[r][col];
    case 'q': return QUEEN_PST[r][col];
    case 'k': return KING_MID_PST[r][col];
  }
}

/**
 * Static board evaluation in centipawns from White's perspective (+ = White ahead, - = Black ahead).
 */
export function evaluateBoardStatic(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) return 0;

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const val = PIECE_VALUES[piece.type] + getPstBonus(piece.type, piece.color, r, c);
      score += piece.color === 'w' ? val : -val;
    }
  }

  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    let scoreA = 0;
    let scoreB = 0;
    if (a.captured) scoreA += 10 * PIECE_VALUES[a.captured] - PIECE_VALUES[a.piece];
    if (b.captured) scoreB += 10 * PIECE_VALUES[b.captured] - PIECE_VALUES[b.piece];
    if (a.promotion) scoreA += PIECE_VALUES[a.promotion];
    if (b.promotion) scoreB += PIECE_VALUES[b.promotion];
    if (a.san.includes('+')) scoreA += 45;
    if (b.san.includes('+')) scoreB += 45;
    return scoreB - scoreA;
  });
}

function quiescence(chess: Chess, alpha: number, beta: number, maximizing: boolean, depthLeft: number): number {
  const standPat = evaluateBoardStatic(chess);
  if (depthLeft <= 0 || chess.isGameOver()) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    let a = Math.max(alpha, standPat);
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion)));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, a, beta, false, depthLeft - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > a) a = score;
    }
    return a;
  } else {
    if (standPat <= alpha) return alpha;
    let b = Math.min(beta, standPat);
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion)));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, b, true, depthLeft - 1);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < b) b = score;
    }
    return b;
  }
}

function minimax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  useQuiescence: boolean
): number {
  if (chess.isGameOver()) {
    return evaluateBoardStatic(chess);
  }
  if (depth <= 0) {
    return useQuiescence ? quiescence(chess, alpha, beta, maximizing, 2) : evaluateBoardStatic(chess);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = minimax(chess, depth - 1, alpha, beta, false, useQuiescence);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = minimax(chess, depth - 1, alpha, beta, true, useQuiescence);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function findBestMove(
  fen: string,
  depth = 2,
  blunderRate = 0,
  useQuiescence = true
): { move: Move; evalCp: number } | null {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;

  // Optional human-like inaccuracy/blunder for lower bot difficulties
  if (blunderRate > 0 && Math.random() < blunderRate) {
    const pool = moves.slice(0, Math.min(moves.length, 6));
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    chess.move(chosen);
    const ev = evaluateBoardStatic(chess);
    return { move: chosen, evalCp: ev };
  }

  const maximizing = chess.turn() === 'w';
  let bestMove = moves[0];
  let bestScore = maximizing ? -Infinity : Infinity;

  for (const move of moves) {
    chess.move(move);
    const score = minimax(chess, Math.max(0, depth - 1), -Infinity, Infinity, !maximizing, useQuiescence);
    chess.undo();

    // Small random tie-breaker so bot games stay varied
    const jitter = (Math.random() - 0.5) * 4;
    if (maximizing) {
      if (score + jitter > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    } else {
      if (score + jitter < bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
  }

  return { move: bestMove, evalCp: bestScore };
}

function classifyMove(cpLoss: number, isBest: boolean): MoveClassification {
  if (isBest || cpLoss <= 12) return 'best';
  if (cpLoss <= 35) return 'excellent';
  if (cpLoss <= 80) return 'good';
  if (cpLoss <= 160) return 'inaccuracy';
  if (cpLoss <= 320) return 'mistake';
  return 'blunder';
}

function cpLossToAccuracy(avgCpLoss: number): number {
  const raw = 100 * Math.exp(-0.0038 * Math.max(0, avgCpLoss));
  return Math.round(Math.min(99.5, Math.max(15, raw)) * 10) / 10;
}

/**
 * Full move-by-move game analyzer from move 1 to end.
 * Uses 2-ply + quiescence search to evaluate every position & identify best moves.
 */
export function analyzeFullGame(movesSan: string[]): GameAnalysisResult {
  const replay = new Chess();
  const analyzed: MoveAnalysis[] = [];
  const evalCurve: number[] = [0];

  const summaryWhite: Record<MoveClassification, number> = {
    best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0,
  };
  const summaryBlack: Record<MoveClassification, number> = {
    best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0,
  };

  let whiteLossSum = 0;
  let whiteMoves = 0;
  let blackLossSum = 0;
  let blackMoves = 0;

  // Use depth 2 for fast, crisp post-game analysis across full games
  const searchDepth = movesSan.length > 90 ? 1 : 2;

  for (let i = 0; i < movesSan.length; i++) {
    const san = movesSan[i];
    const fenBefore = replay.fen();
    const turnColor = replay.turn();
    const maximizing = turnColor === 'w';

    // Best move in current position before playing actual move
    const bestInfo = findBestMove(fenBefore, searchDepth, 0, true);
    const evalBefore = bestInfo
      ? Math.max(-1500, Math.min(1500, bestInfo.evalCp))
      : Math.max(-1500, Math.min(1500, evaluateBoardStatic(replay)));

    let actualMove: Move;
    try {
      actualMove = replay.move(san);
    } catch {
      break;
    }

    const fenAfter = replay.fen();
    let evalAfter: number;
    if (replay.isCheckmate()) {
      evalAfter = turnColor === 'w' ? 1500 : -1500;
    } else if (replay.isDraw()) {
      evalAfter = 0;
    } else {
      const nextEval = minimax(replay, Math.max(0, searchDepth - 1), -Infinity, Infinity, !maximizing, true);
      evalAfter = Math.max(-1500, Math.min(1500, nextEval));
    }

    // Centipawn loss from the mover's perspective
    const rawLoss = maximizing ? evalBefore - evalAfter : evalAfter - evalBefore;
    const cpLoss = Math.max(0, Math.round(rawLoss));
    const isBest = bestInfo ? bestInfo.move.san === actualMove.san : true;
    const classification = classifyMove(cpLoss, isBest);

    if (turnColor === 'w') {
      summaryWhite[classification]++;
      whiteLossSum += Math.min(500, cpLoss);
      whiteMoves++;
    } else {
      summaryBlack[classification]++;
      blackLossSum += Math.min(500, cpLoss);
      blackMoves++;
    }

    evalCurve.push(Math.round(evalAfter) / 100);
    analyzed.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color: turnColor,
      san: actualMove.san,
      from: actualMove.from,
      to: actualMove.to,
      fenBefore,
      fenAfter,
      evalBefore: Math.round(evalBefore) / 100,
      evalAfter: Math.round(evalAfter) / 100,
      cpLoss,
      classification,
      bestMoveSan: bestInfo ? bestInfo.move.san : null,
      bestMoveFrom: bestInfo ? bestInfo.move.from : null,
      bestMoveTo: bestInfo ? bestInfo.move.to : null,
    });
  }

  return {
    moves: analyzed,
    evalCurve,
    accuracyWhite: whiteMoves > 0 ? cpLossToAccuracy(whiteLossSum / whiteMoves) : 100,
    accuracyBlack: blackMoves > 0 ? cpLossToAccuracy(blackLossSum / blackMoves) : 100,
    summaryWhite,
    summaryBlack,
  };
}

export function computeClientEloDelta(ratingA: number, ratingB: number, scoreA: number): number {
  const k = 32;
  const expected = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(k * (scoreA - expected));
}
