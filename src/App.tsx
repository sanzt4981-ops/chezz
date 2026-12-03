import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Swords, Check, X } from 'lucide-react';
import { auth, googleProvider } from './firebase/client';
import {
  ensureUserAndPlayerProfile,
  recordMatchAndUpdateStats,
  recordPuzzleSolve,
  removeFriendship,
  respondFriendRequest,
  sendDirectMessage,
  sendFriendRequest,
  subscribeDirectMessages,
  subscribeFriendships,
  subscribeLeaderboard,
  subscribeMyMatches,
  subscribePlayerProfile,
  subscribePuzzleProgress,
  updatePlayerIdentity,
} from './firebase/store';
import { analyzeFullGame } from './engine/chessAI';
import { OnlineArena } from './components/OnlineArena';
import { BotArena } from './components/BotArena';
import { PuzzlesView } from './components/PuzzlesView';
import { LeaderboardView } from './components/LeaderboardView';
import { FriendsView } from './components/FriendsView';
import { ProfileView } from './components/ProfileView';
import { AnalysisView } from './components/AnalysisView';
import { ErrorBoundary } from './components/ErrorBoundary';
import type {
  AppTab,
  ChessMatchRecord,
  DirectMessageRecord,
  FriendshipRecord,
  IncomingChallenge,
  LiveGameRoom,
  OnlinePlayer,
  PlayerProfile,
  PuzzleProgressRecord,
} from './types/chess';

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('play');

  const [allPlayers, setAllPlayers] = useState<PlayerProfile[]>([]);
  const [myMatches, setMyMatches] = useState<ChessMatchRecord[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessageRecord[]>([]);
  const [puzzleProgress, setPuzzleProgress] = useState<PuzzleProgressRecord | null>(null);

  const [analysisMatch, setAnalysisMatch] = useState<ChessMatchRecord | null>(null);

  // WebSocket real-time state
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);
  const [inQueue, setInQueue] = useState(false);
  const [queueTimeControl, setQueueTimeControl] = useState('5+0');
  const [activeRoom, setActiveRoom] = useState<LiveGameRoom | null>(null);
  const [lastRoomEloDelta, setLastRoomEloDelta] = useState<{ white: number; black: number } | null>(null);
  const [savedMatchForActiveRoom, setSavedMatchForActiveRoom] = useState<ChessMatchRecord | null>(null);
  const [incomingChallenge, setIncomingChallenge] = useState<IncomingChallenge | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  const profileRef = useRef<PlayerProfile | null>(null);
  profileRef.current = profile;

  const savedRoomsRef = useRef<Set<string>>(new Set());

  // Auth listener & profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u && u.emailVerified) {
        try {
          const p = await ensureUserAndPlayerProfile(u);
          setProfile(p);
        } catch (err) {
          console.error('Gagal memuat profil:', err);
        }
      } else {
        setProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // Firestore real-time subscriptions (only when authenticated)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setAllPlayers([]);
      setMyMatches([]);
      setFriendships([]);
      setDirectMessages([]);
      setPuzzleProgress(null);
      return;
    }

    const unsubs = [
      subscribePlayerProfile(user.uid, (p) => {
        if (p) setProfile(p);
      }),
      subscribeLeaderboard((list) => setAllPlayers(list)),
      subscribeMyMatches(user.uid, (list) => setMyMatches(list)),
      subscribeFriendships(user.uid, (list) => setFriendships(list)),
      subscribeDirectMessages(user.uid, (list) => setDirectMessages(list)),
      subscribePuzzleProgress(user.uid, (prog) => setPuzzleProgress(prog)),
    ];

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, user]);

  // WebSocket connection for real-time matchmaking, friend challenges, live chess & chat
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    function connect() {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        const cur = profileRef.current;
        if (cur) {
          ws.send(
            JSON.stringify({
              type: 'auth',
              uid: cur.uid,
              displayName: cur.displayName,
              elo: cur.elo,
              avatarUrl: cur.avatarUrl,
            })
          );
        }
      };

      ws.onmessage = async (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = data.type;
        if (type === 'presence:list' && Array.isArray(data.players)) {
          setOnlinePlayers(data.players as OnlinePlayer[]);
        } else if (type === 'queue:joined') {
          setInQueue(true);
          setQueueTimeControl(String(data.timeControl || '5+0'));
        } else if (type === 'queue:left') {
          setInQueue(false);
        } else if (type === 'challenge:received') {
          setIncomingChallenge(data.challenge as IncomingChallenge);
        } else if (type === 'challenge:declined') {
          setToastText(`${String(data.byName)} menolak tantangan Anda.`);
        } else if (type === 'challenge:error' || type === 'game:error') {
          setToastText(String(data.message || 'Terjadi kesalahan.'));
        } else if (type === 'game:started') {
          setInQueue(false);
          setIncomingChallenge(null);
          setLastRoomEloDelta(null);
          setSavedMatchForActiveRoom(null);
          setActiveRoom(data.room as LiveGameRoom);
          setActiveTab('play');
          setAnalysisMatch(null);
        } else if (type === 'game:updated') {
          setActiveRoom(data.room as LiveGameRoom);
        } else if (type === 'chat:message') {
          const msg = data.message as LiveGameRoom['chatMessages'][number];
          const roomId = data.roomId as string;
          setActiveRoom((prev) =>
            prev && prev.roomId === roomId
              ? { ...prev, chatMessages: [...prev.chatMessages, msg] }
              : prev
          );
        } else if (type === 'game:ended') {
          const endedRoom = data.room as LiveGameRoom;
          const dw = Number(data.eloDeltaWhite || 0);
          const db = Number(data.eloDeltaBlack || 0);
          setActiveRoom(endedRoom);
          setLastRoomEloDelta({ white: dw, black: db });

          const curProfile = profileRef.current;
          if (
            curProfile &&
            endedRoom.movesSan.length > 0 &&
            !savedRoomsRef.current.has(endedRoom.roomId)
          ) {
            savedRoomsRef.current.add(endedRoom.roomId);
            const myColor: 'w' | 'b' = endedRoom.white.uid === curProfile.uid ? 'w' : 'b';
            const analysis = analyzeFullGame(endedRoom.movesSan);
            try {
              const saved = await recordMatchAndUpdateStats({
                currentProfile: curProfile,
                mode: endedRoom.mode,
                timeControl: endedRoom.timeControl,
                whiteId: endedRoom.white.uid,
                whiteName: endedRoom.white.displayName,
                whiteElo: endedRoom.white.elo,
                blackId: endedRoom.black.uid,
                blackName: endedRoom.black.displayName,
                blackElo: endedRoom.black.elo,
                winner: endedRoom.winner || 'draw',
                reason: endedRoom.reason || 'Selesai',
                pgn: endedRoom.pgn,
                movesSan: endedRoom.movesSan,
                evals: analysis.evalCurve,
                accuracyWhite: analysis.accuracyWhite,
                accuracyBlack: analysis.accuracyBlack,
                eloDeltaWhite: dw,
                eloDeltaBlack: db,
                myColor,
                customMatchId: endedRoom.roomId,
                skipMatchDocWrite: myColor === 'b',
              });
              setSavedMatchForActiveRoom(saved);
            } catch (err) {
              console.error('Gagal menyimpan pertandingan daring:', err);
            }
          }
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    }

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Re-authenticate WebSocket whenever profile loads/changes
  useEffect(() => {
    if (profile && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'auth',
          uid: profile.uid,
          displayName: profile.displayName,
          elo: profile.elo,
          avatarUrl: profile.avatarUrl,
        })
      );
    }
  }, [profile]);

  useEffect(() => {
    if (!toastText) return;
    const t = window.setTimeout(() => setToastText(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastText]);

  function sendWs(payload: unknown) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }

  async function handleSignIn() {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Login gagal:', err);
      setToastText('Gagal masuk dengan Google. Silakan coba lagi.');
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setActiveRoom(null);
    setInQueue(false);
  }

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'play', label: 'Bermain' },
    { id: 'bots', label: 'Bot' },
    { id: 'puzzles', label: 'Puzzle' },
    { id: 'leaderboard', label: 'Peringkat' },
    { id: 'friends', label: 'Teman' },
  ];

  return (
    <div className="min-h-screen bg-[#0E1116] text-[#F0F2F5] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-white/10 bg-[#0E1116]/95 sticky top-0 z-40 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setAnalysisMatch(null);
              setActiveTab('play');
            }}
            className="font-display text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Chezz
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = !analysisMatch && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAnalysisMatch(null);
                    setActiveTab(item.id);
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-white border-emerald-500'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            {profile ? (
              <button
                type="button"
                onClick={() => {
                  setAnalysisMatch(null);
                  setActiveTab('profile');
                }}
                className="px-4 py-2 rounded-lg bg-[#161B22] hover:bg-[#1E242E] border border-white/10 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              >
                {profile.displayName} · {profile.elo}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk
              </button>
            )}
          </div>
        </div>

        {/* Mobile Secondary Nav */}
        <div className="md:hidden border-t border-white/5 px-4 py-2 flex items-center gap-4 overflow-x-auto chess-scroll">
          {navItems.map((item) => {
            const isActive = !analysisMatch && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAnalysisMatch(null);
                  setActiveTab(item.id);
                }}
                className={`text-xs font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 ${
                  isActive ? 'text-white border-emerald-500' : 'text-slate-400 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Incoming Real-Time Friend Challenge Prompt */}
      {incomingChallenge && (
        <div className="bg-emerald-950/80 border-b border-emerald-500/40 px-4 py-3">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-white">
              <Swords className="w-4 h-4 text-emerald-400" />
              <span>
                <strong>{incomingChallenge.fromName}</strong> ({incomingChallenge.fromElo} ELO)
                menantang Anda bertanding ({incomingChallenge.timeControl})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  sendWs({
                    type: 'challenge:accept',
                    challengeId: incomingChallenge.challengeId,
                  })
                }
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Terima
              </button>
              <button
                type="button"
                onClick={() => {
                  sendWs({
                    type: 'challenge:decline',
                    challengeId: incomingChallenge.challengeId,
                  });
                  setIncomingChallenge(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#212832] hover:bg-[#2C3544] text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Tolak
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Brief Feedback Toast */}
      {toastText && (
        <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="bg-[#161B22] border border-white/15 rounded-xl px-4 py-2.5 text-xs text-slate-200 flex items-center justify-between">
            <span>{toastText}</span>
            <button
              type="button"
              onClick={() => setToastText(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {analysisMatch ? (
          <AnalysisView match={analysisMatch} onClose={() => setAnalysisMatch(null)} />
        ) : activeTab === 'play' ? (
          <OnlineArena
            profile={profile}
            wsConnected={wsConnected}
            inQueue={inQueue}
            queueTimeControl={queueTimeControl}
            onlinePlayers={onlinePlayers}
            activeRoom={activeRoom}
            lastRoomEloDelta={lastRoomEloDelta}
            savedMatchForActiveRoom={savedMatchForActiveRoom}
            onJoinQueue={(tc) => sendWs({ type: 'queue:join', timeControl: tc })}
            onLeaveQueue={() => sendWs({ type: 'queue:leave' })}
            onSendMove={(roomId, from, to, promotion) =>
              sendWs({ type: 'game:move', roomId, from, to, promotion })
            }
            onResign={(roomId) => sendWs({ type: 'game:resign', roomId })}
            onOfferDraw={(roomId) => sendWs({ type: 'game:draw_offer', roomId })}
            onRespondDraw={(roomId, accept) =>
              sendWs({ type: accept ? 'game:draw_accept' : 'game:draw_decline', roomId })
            }
            onSendChat={(roomId, text) => sendWs({ type: 'chat:send', roomId, text })}
            onClearRoom={() => {
              setActiveRoom(null);
              setLastRoomEloDelta(null);
              setSavedMatchForActiveRoom(null);
            }}
            onOpenAnalysis={(m) => setAnalysisMatch(m)}
            onRequireSignIn={handleSignIn}
          />
        ) : activeTab === 'bots' ? (
          <BotArena
            profile={profile}
            onSaveBotMatch={async (matchPayload) => {
              if (!profile) return null;
              return recordMatchAndUpdateStats({
                currentProfile: profile,
                ...matchPayload,
              });
            }}
            onOpenAnalysis={(m) => setAnalysisMatch(m)}
          />
        ) : activeTab === 'puzzles' ? (
          <PuzzlesView
            profile={profile}
            puzzleProgress={puzzleProgress}
            onPuzzleSolved={async (puzzleId, rating, dailyKey, solvedCleanly) => {
              if (!profile) return;
              await recordPuzzleSolve(profile, puzzleId, rating, dailyKey, solvedCleanly);
            }}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView
            profile={profile}
            players={allPlayers}
            onRequireSignIn={handleSignIn}
          />
        ) : activeTab === 'friends' ? (
          <FriendsView
            profile={profile}
            allPlayers={allPlayers}
            onlinePlayers={onlinePlayers}
            friendships={friendships}
            directMessages={directMessages}
            onSendFriendRequest={async (target) => {
              if (!profile) return;
              await sendFriendRequest(profile, target);
            }}
            onRespondFriendRequest={respondFriendRequest}
            onRemoveFriendship={removeFriendship}
            onChallengeFriend={(targetUid, timeControl, preferredColor) =>
              sendWs({ type: 'challenge:send', targetUid, timeControl, preferredColor })
            }
            onSendDirectMessage={async (recipientId, text) => {
              if (!profile) return;
              await sendDirectMessage(profile, recipientId, text);
              sendWs({ type: 'dm:notify', targetUid: recipientId, text });
            }}
            onRequireSignIn={handleSignIn}
          />
        ) : (
          <ProfileView
            profile={profile}
            matches={myMatches}
            onUpdateIdentity={async (displayName, bio) => {
              if (!profile) return;
              await updatePlayerIdentity(profile.uid, displayName, bio);
            }}
            onOpenAnalysis={(m) => setAnalysisMatch(m)}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <footer className="border-t border-white/5 py-5 text-center text-xs text-slate-500">
        Chezz · Arena Catur Daring, Bot Adaptif &amp; Analisis Langkah
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
