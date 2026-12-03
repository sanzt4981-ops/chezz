import React, { useMemo, useState } from 'react';
import { Search, Trophy } from 'lucide-react';
import type { PlayerProfile } from '../types/chess';

interface LeaderboardViewProps {
  profile: PlayerProfile | null;
  players: PlayerProfile[];
  onRequireSignIn: () => void;
}

export function LeaderboardView({ profile, players, onRequireSignIn }: LeaderboardViewProps) {
  const [search, setSearch] = useState('');

  const rankedPlayers = useMemo(() => {
    const sorted = [...players].sort((a, b) => b.elo - a.elo);
    return sorted.map((p, idx) => ({ ...p, rank: idx + 1 }));
  }, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rankedPlayers;
    return rankedPlayers.filter((p) => p.displayName.toLowerCase().includes(q));
  }, [rankedPlayers, search]);

  const myRankEntry = useMemo(() => {
    if (!profile) return null;
    return rankedPlayers.find((p) => p.uid === profile.uid) || null;
  }, [rankedPlayers, profile]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            Papan Peringkat Global
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Peringkat ELO komunitas Chezz secara langsung berdasarkan hasil pertandingan
            daring dan catatan kemenangan.
          </p>
        </div>

        {profile && myRankEntry && (
          <div className="flex items-center gap-6 text-sm bg-[#161B22] border border-white/10 rounded-xl px-4 py-2.5">
            <div>
              <span className="text-xs text-slate-400 block">Posisi Anda</span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                #{myRankEntry.rank} dari {rankedPlayers.length}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block">ELO Saat Ini</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {myRankEntry.elo}
              </span>
            </div>
          </div>
        )}
      </div>

      {!profile ? (
        <div className="bg-[#161B22] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-white">
              Masuk untuk Melihat Peringkat Global
            </h2>
            <p className="text-sm text-slate-400">
              Papan peringkat menampilkan posisi seluruh pecatur terdaftar secara real-time.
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
      ) : (
        <div className="bg-[#161B22] border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama pecatur..."
                className="w-full bg-[#0E1116] border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              Menampilkan {filtered.length} pemain
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400 bg-[#0E1116]/60">
                  <th className="py-3 px-4 font-medium">Peringkat</th>
                  <th className="py-3 px-4 font-medium">Pemain</th>
                  <th className="py-3 px-4 font-medium text-right">ELO</th>
                  <th className="py-3 px-4 font-medium text-right">Puncak ELO</th>
                  <th className="py-3 px-4 font-medium text-right">M / S / K</th>
                  <th className="py-3 px-4 font-medium text-right">Rasio Menang</th>
                  <th className="py-3 px-4 font-medium text-right">Puzzle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                      Tidak ada pemain yang cocok dengan pencarian Anda.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const isMe = p.uid === profile.uid;
                    const winRate =
                      p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0;
                    return (
                      <tr
                        key={p.uid}
                        className={`transition-colors ${
                          isMe ? 'bg-emerald-950/30' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold tabular-nums text-slate-300">
                          #{p.rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {p.avatarUrl ? (
                              <img
                                src={p.avatarUrl}
                                alt={p.displayName}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover border border-white/10"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#212832] border border-white/10 flex items-center justify-center text-xs font-semibold text-slate-200">
                                {p.displayName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-medium text-white">
                                {p.displayName} {isMe ? '(Anda)' : ''}
                              </div>
                              <div className="text-xs text-slate-400">
                                {p.gamesPlayed} pertandingan
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                          {p.elo}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                          {p.peakElo}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                          {p.wins}/{p.draws}/{p.losses}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                          {winRate}%
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                          {p.puzzlesSolved}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
