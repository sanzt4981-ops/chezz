export type AppTab = 'play' | 'bots' | 'puzzles' | 'leaderboard' | 'friends' | 'profile';

export interface PlayerProfile {
  uid: string;
  displayName: string;
  usernameLower: string;
  avatarUrl: string;
  elo: number;
  peakElo: number;
  puzzleRating: number;
  puzzleStreak: number;
  puzzlesSolved: number;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  winStreak: number;
  achievements: string[];
  bio: string;
  isPublic: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChessMatchRecord {
  matchId: string;
  ownerId: string;
  mode: 'online' | 'bot' | 'friend';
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
  participantIds: string[];
  isPublic: boolean;
  createdAt?: unknown;
}

export interface FriendshipRecord {
  friendshipId: string;
  requesterId: string;
  recipientId: string;
  requesterName: string;
  recipientName: string;
  requesterElo: number;
  recipientElo: number;
  participantIds: string[];
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectMessageRecord {
  messageId: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  participantIds: string[];
  text: string;
  createdAt?: unknown;
}

export interface PuzzleProgressRecord {
  uid: string;
  solvedPuzzleIds: string[];
  dailySolvedDates: string[];
  updatedAt?: unknown;
}

export type MoveClassification =
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface MoveAnalysis {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number;
  evalAfter: number;
  cpLoss: number;
  classification: MoveClassification;
  bestMoveSan: string | null;
  bestMoveFrom: string | null;
  bestMoveTo: string | null;
}

export interface GameAnalysisResult {
  moves: MoveAnalysis[];
  evalCurve: number[];
  accuracyWhite: number;
  accuracyBlack: number;
  summaryWhite: Record<MoveClassification, number>;
  summaryBlack: Record<MoveClassification, number>;
}

export type PuzzleDifficulty = 'mudah' | 'menengah' | 'sulit' | 'master';

export interface ChessPuzzle {
  id: string;
  title: string;
  theme: string;
  difficulty: PuzzleDifficulty;
  rating: number;
  fen: string;
  solution: string[]; // UCI moves e.g. ["d1h5", "g7g6", "h5e5"]
  hint: string;
  explanation: string;
}

export interface BotOpponent {
  id: string;
  name: string;
  title: string;
  elo: number;
  depth: number;
  blunderRate: number;
  avatar: string;
  description: string;
  style: string;
}

export interface OnlinePlayer {
  uid: string;
  displayName: string;
  elo: number;
  avatarUrl: string;
  status: 'idle' | 'queue' | 'playing';
}

export interface InGameChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface LiveGameRoom {
  roomId: string;
  mode: 'online' | 'friend';
  timeControl: string;
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  inCheck: boolean;
  white: { uid: string; displayName: string; elo: number; avatarUrl: string };
  black: { uid: string; displayName: string; elo: number; avatarUrl: string };
  whiteTimeMs: number;
  blackTimeMs: number;
  movesSan: string[];
  lastMove: { from: string; to: string } | null;
  drawOfferBy: 'white' | 'black' | null;
  chatMessages: InGameChatMessage[];
  status: 'active' | 'ended';
  winner: 'white' | 'black' | 'draw' | null;
  reason: string | null;
}

export interface IncomingChallenge {
  challengeId: string;
  fromUid: string;
  fromName: string;
  fromElo: number;
  toUid: string;
  timeControl: string;
  preferredColor: 'white' | 'black' | 'random';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  tier: 'perunggu' | 'perak' | 'emas';
}
