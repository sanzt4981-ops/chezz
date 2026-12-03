import React, { useMemo, useState } from 'react';
import {
  Check,
  MessageSquare,
  Search,
  Send,
  Swords,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectMessageRecord,
  FriendshipRecord,
  OnlinePlayer,
  PlayerProfile,
} from '../types/chess';

interface FriendsViewProps {
  profile: PlayerProfile | null;
  allPlayers: PlayerProfile[];
  onlinePlayers: OnlinePlayer[];
  friendships: FriendshipRecord[];
  directMessages: DirectMessageRecord[];
  onSendFriendRequest: (target: PlayerProfile) => Promise<void>;
  onRespondFriendRequest: (friendshipId: string, status: 'accepted' | 'declined') => Promise<void>;
  onRemoveFriendship: (friendshipId: string) => Promise<void>;
  onChallengeFriend: (
    targetUid: string,
    timeControl: string,
    preferredColor: 'white' | 'black' | 'random'
  ) => void;
  onSendDirectMessage: (recipientId: string, text: string) => Promise<void>;
  onRequireSignIn: () => void;
}

export function FriendsView({
  profile,
  allPlayers,
  onlinePlayers,
  friendships,
  directMessages,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriendship,
  onChallengeFriend,
  onSendDirectMessage,
  onRequireSignIn,
}: FriendsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [challengeTc, setChallengeTc] = useState('5+0');
  const [challengeColor, setChallengeColor] = useState<'white' | 'black' | 'random'>('random');
  const [activeChatFriend, setActiveChatFriend] = useState<PlayerProfile | null>(null);
  const [dmInput, setDmInput] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const onlineMap = useMemo(() => {
    const m = new Map<string, OnlinePlayer>();
    for (const op of onlinePlayers) m.set(op.uid, op);
    return m;
  }, [onlinePlayers]);

  const playerMap = useMemo(() => {
    const m = new Map<string, PlayerProfile>();
    for (const p of allPlayers) m.set(p.uid, p);
    return m;
  }, [allPlayers]);

  const incomingRequests = useMemo(() => {
    if (!profile) return [];
    return friendships.filter((f) => f.status === 'pending' && f.recipientId === profile.uid);
  }, [friendships, profile]);

  const acceptedFriends = useMemo(() => {
    if (!profile) return [];
    return friendships
      .filter((f) => f.status === 'accepted')
      .map((f) => {
        const otherUid = f.requesterId === profile.uid ? f.recipientId : f.requesterId;
        const otherProfile = playerMap.get(otherUid) || {
          uid: otherUid,
          displayName: f.requesterId === profile.uid ? f.recipientName : f.requesterName,
          usernameLower: '',
          avatarUrl: '',
          elo: f.requesterId === profile.uid ? f.recipientElo : f.requesterElo,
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
          bio: '',
          isPublic: true,
        };
        return { friendship: f, friend: otherProfile };
      });
  }, [friendships, profile, playerMap]);

  const relationByUid = useMemo(() => {
    const m = new Map<string, FriendshipRecord>();
    if (!profile) return m;
    for (const f of friendships) {
      const other = f.requesterId === profile.uid ? f.recipientId : f.requesterId;
      m.set(other, f);
    }
    return m;
  }, [friendships, profile]);

  const searchResults = useMemo(() => {
    if (!profile) return [];
    const q = searchQuery.trim().toLowerCase();
    return allPlayers
      .filter((p) => p.uid !== profile.uid)
      .filter((p) => (!q ? true : p.displayName.toLowerCase().includes(q)))
      .slice(0, 20);
  }, [allPlayers, profile, searchQuery]);

  const activeThread = useMemo(() => {
    if (!profile || !activeChatFriend) return [];
    return directMessages.filter(
      (m) =>
        (m.senderId === profile.uid && m.recipientId === activeChatFriend.uid) ||
        (m.senderId === activeChatFriend.uid && m.recipientId === profile.uid)
    );
  }, [directMessages, profile, activeChatFriend]);

  if (!profile) {
    return (
      <div className="bg-[#161B22] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <Users className="w-8 h-8 text-emerald-400 mx-auto" />
        <div className="space-y-1 max-w-md mx-auto">
          <h2 className="text-lg font-semibold text-white">Cari Teman &amp; Tantang Langsung</h2>
          <p className="text-sm text-slate-400">
            Masuk dengan akun Google Anda untuk mencari pemain lain, berteman, mengirim pesan, dan
            mengundang mereka bertanding langsung.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Masuk dengan Google
        </button>
      </div>
    );
  }

  async function handleSendDm(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChatFriend || !dmInput.trim()) return;
    const text = dmInput.trim();
    setDmInput('');
    await onSendDirectMessage(activeChatFriend.uid, text);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            Teman &amp; Pertandingan Langsung
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Cari pecatur lain di komunitas, kirim permintaan pertemanan, ajak tanding langsung,
            atau kirim pesan kapan saja.
          </p>
        </div>

        {/* Challenge Presets */}
        <div className="flex flex-wrap items-center gap-2 bg-[#161B22] border border-white/10 rounded-xl p-2 text-xs">
          <span className="text-slate-400 px-2">Setelan Tantangan:</span>
          <select
            value={challengeTc}
            onChange={(e) => setChallengeTc(e.target.value)}
            className="bg-[#0E1116] border border-white/10 rounded-lg px-2.5 py-1.5 text-white focus:outline-none"
          >
            <option value="3+2">3+2 Blitz</option>
            <option value="5+0">5+0 Blitz</option>
            <option value="10+0">10+0 Rapid</option>
            <option value="15+10">15+10 Klasik</option>
          </select>
          <select
            value={challengeColor}
            onChange={(e) =>
              setChallengeColor(e.target.value as 'white' | 'black' | 'random')
            }
            className="bg-[#0E1116] border border-white/10 rounded-lg px-2.5 py-1.5 text-white focus:outline-none"
          >
            <option value="random">Warna Acak</option>
            <option value="white">Saya Putih</option>
            <option value="black">Saya Hitam</option>
          </select>
        </div>
      </div>

      {feedbackMsg && (
        <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl px-4 py-3 text-xs text-emerald-200 flex items-center justify-between">
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Friend Requests + Friend List + Friend Search */}
        <div className="lg:col-span-7 space-y-6">
          {/* Incoming Friend Requests */}
          {incomingRequests.length > 0 && (
            <div className="bg-[#161B22] border border-amber-500/35 rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white">
                Permintaan Pertemanan Masuk ({incomingRequests.length})
              </h2>
              <div className="space-y-2">
                {incomingRequests.map((req) => (
                  <div
                    key={req.friendshipId}
                    className="flex items-center justify-between gap-3 bg-[#0E1116] border border-white/10 rounded-lg px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{req.requesterName}</div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums">
                        {req.requesterElo} ELO
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void onRespondFriendRequest(req.friendshipId, 'accepted')
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Terima
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onRespondFriendRequest(req.friendshipId, 'declined')
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#212832] hover:bg-[#2C3544] text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Accepted Friends */}
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-white">
              Daftar Teman ({acceptedFriends.length})
            </h2>
            {acceptedFriends.length === 0 ? (
              <p className="text-sm text-slate-400">
                Anda belum memiliki teman. Cari pecatur melalui kolom pencarian di bawah.
              </p>
            ) : (
              <div className="space-y-2.5">
                {acceptedFriends.map(({ friendship, friend }) => {
                  const presence = onlineMap.get(friend.uid);
                  return (
                    <div
                      key={friendship.friendshipId}
                      className="flex flex-wrap items-center justify-between gap-3 bg-[#0E1116] border border-white/10 rounded-xl p-3.5"
                    >
                      <div>
                        <div className="text-sm font-medium text-white">{friend.displayName}</div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {friend.elo} ELO ·{' '}
                          {presence
                            ? presence.status === 'playing'
                              ? 'Daring (Sedang Bertanding)'
                              : 'Daring'
                            : 'Luring'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveChatFriend(friend)}
                          className="px-3 py-1.5 rounded-lg bg-[#1B222C] hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Pesan
                        </button>
                        <button
                          type="button"
                          disabled={!presence || presence.status === 'playing'}
                          onClick={() => {
                            onChallengeFriend(friend.uid, challengeTc, challengeColor);
                            setFeedbackMsg(
                              `Tantangan (${challengeTc}) dikirim ke ${friend.displayName}.`
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          Tantang
                        </button>
                        <button
                          type="button"
                          aria-label="Hapus teman"
                          onClick={() => void onRemoveFriendship(friendship.friendshipId)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Search Community Players */}
          <div className="bg-[#161B22] border border-white/10 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-white">Cari Pemain &amp; Tambah Teman</h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama pemain..."
                className="w-full bg-[#0E1116] border border-white/10 rounded-lg pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto chess-scroll pr-1">
              {searchResults.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Belum ada pemain lain yang ditemukan.
                </p>
              ) : (
                searchResults.map((p) => {
                  const rel = relationByUid.get(p.uid);
                  const presence = onlineMap.get(p.uid);
                  return (
                    <div
                      key={p.uid}
                      className="flex items-center justify-between gap-3 bg-[#0E1116] border border-white/10 rounded-lg px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {p.displayName}
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {p.elo} ELO · {presence ? 'Daring' : 'Luring'}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {!rel || rel.status === 'declined' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              if (rel) await onRemoveFriendship(rel.friendshipId);
                              await onSendFriendRequest(p);
                              setFeedbackMsg(`Permintaan pertemanan dikirim ke ${p.displayName}.`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs text-emerald-200 font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Tambah Teman
                          </button>
                        ) : rel.status === 'pending' ? (
                          <span className="text-xs text-amber-300">Menunggu Konfirmasi</span>
                        ) : (
                          <span className="text-xs text-emerald-400">Sudah Berteman</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Direct Friend Messaging Panel */}
        <div className="lg:col-span-5 bg-[#161B22] border border-white/10 rounded-xl p-5 flex flex-col gap-4 min-h-[420px]">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">
                {activeChatFriend ? `Pesan · ${activeChatFriend.displayName}` : 'Obrolan Teman'}
              </h2>
            </div>
            {activeChatFriend && (
              <span className="text-xs text-slate-400 font-mono">
                {onlineMap.has(activeChatFriend.uid) ? 'Daring' : 'Luring'}
              </span>
            )}
          </div>

          {!activeChatFriend ? (
            <div className="flex-1 flex items-center justify-center text-center p-6">
              <p className="text-sm text-slate-400 max-w-xs">
                Pilih tombol &ldquo;Pesan&rdquo; pada salah satu teman Anda untuk memulai percakapan
                atau mengatur jadwal tanding.
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 max-h-80 overflow-y-auto chess-scroll space-y-2.5 bg-[#0E1116] border border-white/10 rounded-xl p-3.5">
                {activeThread.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada pesan dengan {activeChatFriend.displayName}. Mulailah menyapa!
                  </p>
                ) : (
                  activeThread.map((msg) => {
                    const isMine = msg.senderId === profile.uid;
                    return (
                      <div
                        key={msg.messageId}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`px-3 py-2 rounded-xl text-xs max-w-[85%] break-words ${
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

              <form onSubmit={handleSendDm} className="flex items-center gap-2">
                <input
                  type="text"
                  value={dmInput}
                  onChange={(e) => setDmInput(e.target.value)}
                  maxLength={500}
                  placeholder={`Kirim pesan ke ${activeChatFriend.displayName}...`}
                  className="flex-1 bg-[#0E1116] border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  aria-label="Kirim pesan teman"
                  className="p-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
