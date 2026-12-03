import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './client';
import type {
  ChessMatchRecord,
  DirectMessageRecord,
  FriendshipRecord,
  PlayerProfile,
  PuzzleProgressRecord,
} from '../types/chess';
import { evaluateAchievements } from '../data/achievements';

export async function ensureUserAndPlayerProfile(user: User): Promise<PlayerProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const playerPath = `players/${uid}`;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      await setDoc(doc(db, 'users', uid), {
        uid,
        email: (user.email || 'user@example.com').slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  try {
    const playerSnap = await getDoc(doc(db, 'players', uid));
    if (playerSnap.exists()) {
      return playerSnap.data() as PlayerProfile;
    }

    const rawName = (user.displayName || user.email?.split('@')[0] || 'Pecatur').trim();
    const displayName = rawName.length >= 2 ? rawName.slice(0, 40) : `${rawName}01`;
    const newProfile: PlayerProfile = {
      uid,
      displayName,
      usernameLower: displayName.toLowerCase(),
      avatarUrl: (user.photoURL || '').slice(0, 500),
      elo: 1200,
      peakElo: 1200,
      puzzleRating: 1200,
      puzzleStreak: 0,
      puzzlesSolved: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      gamesPlayed: 0,
      winStreak: 0,
      achievements: [],
      bio: 'Siap bertanding di papan Chezz.',
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'players', uid), newProfile);
    const createdSnap = await getDoc(doc(db, 'players', uid));
    return createdSnap.data() as PlayerProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, playerPath);
  }
}

export async function updatePlayerIdentity(
  uid: string,
  displayName: string,
  bio: string
): Promise<void> {
  const cleanName = displayName.trim().slice(0, 40);
  const cleanBio = bio.trim().slice(0, 200);
  if (cleanName.length < 2) return;
  try {
    await updateDoc(doc(db, 'players', uid), {
      displayName: cleanName,
      usernameLower: cleanName.toLowerCase(),
      bio: cleanBio,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `players/${uid}`);
  }
}

export async function recordMatchAndUpdateStats(params: {
  currentProfile: PlayerProfile;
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
  myColor: 'w' | 'b';
  beatMasterBot?: boolean;
  customMatchId?: string;
  skipMatchDocWrite?: boolean;
}): Promise<ChessMatchRecord> {
  const uid = params.currentProfile.uid;
  const matchId =
    params.customMatchId || `match_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const clampedWhiteDelta = Math.max(-64, Math.min(64, Math.round(params.eloDeltaWhite)));
  const clampedBlackDelta = Math.max(-64, Math.min(64, Math.round(params.eloDeltaBlack)));

  const participantIds =
    params.whiteId !== params.blackId && !params.whiteId.startsWith('bot_') && !params.blackId.startsWith('bot_')
      ? [params.whiteId, params.blackId]
      : [uid];

  const matchRecord: ChessMatchRecord = {
    matchId,
    ownerId: uid,
    mode: params.mode,
    timeControl: params.timeControl.slice(0, 30),
    whiteId: params.whiteId.slice(0, 128),
    whiteName: params.whiteName.slice(0, 50),
    whiteElo: Math.round(params.whiteElo),
    blackId: params.blackId.slice(0, 128),
    blackName: params.blackName.slice(0, 50),
    blackElo: Math.round(params.blackElo),
    winner: params.winner,
    reason: params.reason.slice(0, 60),
    pgn: params.pgn.slice(0, 16000),
    movesSan: params.movesSan.slice(0, 400),
    evals: params.evals.slice(0, 400).map((n) => Math.round(n * 100) / 100),
    accuracyWhite: Math.round(params.accuracyWhite * 10) / 10,
    accuracyBlack: Math.round(params.accuracyBlack * 10) / 10,
    eloDeltaWhite: clampedWhiteDelta,
    eloDeltaBlack: clampedBlackDelta,
    participantIds,
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  if (!params.skipMatchDocWrite) {
    try {
      await setDoc(doc(db, 'matches', matchId), matchRecord);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `matches/${matchId}`);
    }
  }

  const myDelta = params.myColor === 'w' ? clampedWhiteDelta : clampedBlackDelta;
  const myAccuracy = params.myColor === 'w' ? params.accuracyWhite : params.accuracyBlack;
  const won =
    (params.winner === 'white' && params.myColor === 'w') ||
    (params.winner === 'black' && params.myColor === 'b');
  const drew = params.winner === 'draw';

  const nextElo = Math.max(100, Math.min(4000, params.currentProfile.elo + myDelta));
  const nextPeak = Math.max(params.currentProfile.peakElo, nextElo);
  const nextWins = params.currentProfile.wins + (won ? 1 : 0);
  const nextLosses = params.currentProfile.losses + (!won && !drew ? 1 : 0);
  const nextDraws = params.currentProfile.draws + (drew ? 1 : 0);
  const nextGames = params.currentProfile.gamesPlayed + 1;
  const nextStreak = won ? params.currentProfile.winStreak + 1 : 0;

  const updatedDraft: PlayerProfile = {
    ...params.currentProfile,
    elo: nextElo,
    peakElo: nextPeak,
    wins: nextWins,
    losses: nextLosses,
    draws: nextDraws,
    gamesPlayed: nextGames,
    winStreak: nextStreak,
  };
  const nextAchievements = evaluateAchievements(updatedDraft, {
    won,
    accuracy: myAccuracy,
    beatMasterBot: params.beatMasterBot,
  });

  try {
    await updateDoc(doc(db, 'players', uid), {
      elo: nextElo,
      peakElo: nextPeak,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      gamesPlayed: nextGames,
      winStreak: nextStreak,
      achievements: nextAchievements,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `players/${uid}`);
  }

  return matchRecord;
}

export async function recordPuzzleSolve(
  currentProfile: PlayerProfile,
  puzzleId: string,
  puzzleRating: number,
  dailyDateKey: string | null,
  solvedCleanly: boolean
): Promise<void> {
  const uid = currentProfile.uid;
  const progressRef = doc(db, 'puzzleProgress', uid);

  let solvedIds: string[] = [];
  let dailyDates: string[] = [];
  let exists = false;

  try {
    const snap = await getDoc(progressRef);
    if (snap.exists()) {
      exists = true;
      const data = snap.data() as PuzzleProgressRecord;
      solvedIds = Array.isArray(data.solvedPuzzleIds) ? data.solvedPuzzleIds : [];
      dailyDates = Array.isArray(data.dailySolvedDates) ? data.dailySolvedDates : [];
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `puzzleProgress/${uid}`);
  }

  const nextSolved = Array.from(new Set([...solvedIds, puzzleId])).slice(-200);
  const nextDaily = dailyDateKey
    ? Array.from(new Set([...dailyDates, dailyDateKey])).slice(-100)
    : dailyDates.slice(-100);

  try {
    if (!exists) {
      await setDoc(progressRef, {
        uid,
        solvedPuzzleIds: nextSolved,
        dailySolvedDates: nextDaily,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(progressRef, {
        solvedPuzzleIds: nextSolved,
        dailySolvedDates: nextDaily,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `puzzleProgress/${uid}`);
  }

  const ratingChange = solvedCleanly
    ? Math.max(8, Math.min(28, Math.round(16 + (puzzleRating - currentProfile.puzzleRating) / 60)))
    : -12;
  const nextPuzzleRating = Math.max(100, Math.min(4000, currentProfile.puzzleRating + ratingChange));
  const nextStreak = solvedCleanly ? currentProfile.puzzleStreak + 1 : 0;
  const nextCount = solvedCleanly ? currentProfile.puzzlesSolved + 1 : currentProfile.puzzlesSolved;

  const updatedDraft: PlayerProfile = {
    ...currentProfile,
    puzzleRating: nextPuzzleRating,
    puzzleStreak: nextStreak,
    puzzlesSolved: nextCount,
  };
  const nextAchievements = evaluateAchievements(updatedDraft);

  try {
    await updateDoc(doc(db, 'players', uid), {
      puzzleRating: nextPuzzleRating,
      puzzleStreak: nextStreak,
      puzzlesSolved: nextCount,
      achievements: nextAchievements,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `players/${uid}`);
  }
}

export function subscribePlayerProfile(
  uid: string,
  onData: (profile: PlayerProfile | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'players', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as PlayerProfile) : null);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `players/${uid}`);
    }
  );
}

export function subscribePuzzleProgress(
  uid: string,
  onData: (progress: PuzzleProgressRecord | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'puzzleProgress', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as PuzzleProgressRecord) : null);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `puzzleProgress/${uid}`);
    }
  );
}

export function subscribeLeaderboard(
  onData: (players: PlayerProfile[]) => void
): Unsubscribe {
  const q = query(collection(db, 'players'), where('isPublic', '==', true), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as PlayerProfile);
      list.sort((a, b) => b.elo - a.elo);
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'players');
    }
  );
}

export function subscribeMyMatches(
  uid: string,
  onData: (matches: ChessMatchRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'matches'),
    where('participantIds', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as ChessMatchRecord);
      list.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'matches');
    }
  );
}

export function subscribeFriendships(
  uid: string,
  onData: (friendships: FriendshipRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'friendships'),
    where('participantIds', 'array-contains', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as FriendshipRecord));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friendships');
    }
  );
}

export async function sendFriendRequest(
  me: PlayerProfile,
  target: PlayerProfile
): Promise<void> {
  const pair = [me.uid, target.uid].sort();
  const friendshipId = `fr_${pair[0].slice(0, 20)}_${pair[1].slice(0, 20)}`;
  try {
    await setDoc(doc(db, 'friendships', friendshipId), {
      friendshipId,
      requesterId: me.uid,
      recipientId: target.uid,
      requesterName: me.displayName.slice(0, 50),
      recipientName: target.displayName.slice(0, 50),
      requesterElo: Math.round(me.elo),
      recipientElo: Math.round(target.elo),
      participantIds: [me.uid, target.uid],
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `friendships/${friendshipId}`);
  }
}

export async function respondFriendRequest(
  friendshipId: string,
  status: 'accepted' | 'declined'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendships', friendshipId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friendships/${friendshipId}`);
  }
}

export async function removeFriendship(friendshipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'friendships', friendshipId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `friendships/${friendshipId}`);
  }
}

export function subscribeDirectMessages(
  uid: string,
  onData: (messages: DirectMessageRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'directMessages'),
    where('participantIds', 'array-contains', uid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as DirectMessageRecord);
      list.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        return ta - tb;
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'directMessages');
    }
  );
}

export async function sendDirectMessage(
  me: PlayerProfile,
  recipientId: string,
  text: string
): Promise<void> {
  const cleanText = text.trim().slice(0, 500);
  if (!cleanText) return;
  const messageId = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'directMessages', messageId), {
      messageId,
      senderId: me.uid,
      senderName: me.displayName.slice(0, 50),
      recipientId,
      participantIds: [me.uid, recipientId],
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `directMessages/${messageId}`);
  }
}
