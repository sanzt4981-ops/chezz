import React, { useState } from 'react';
import { Award, BarChart3, LogOut, Save, User as UserIcon } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';
import type { ChessMatchRecord, PlayerProfile } from '../types/chess';

interface ProfileViewProps {
  profile: PlayerProfile | null;
  matches: ChessMatchRecord[];
  onUpdateIdentity: (displayName: string, bio: string) => Promise<void>;
  onOpenAnalysis: (match: ChessMatchRecord) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function ProfileView({
  profile,
  matches,
  onUpdateIdentity,
  onOpenAnalysis,
  onSignIn,
  onSignOut,
}: ProfileViewProps) {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile?.displayName || '');
  const [bioInput, setBioInput] = useState(profile?.bio || '');
  const [saving, setSaving] = useState(false);

  if (!profile) {
    return (
      <div className="bg-[#161B22] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <UserIcon className="w-8 h-8 text-emerald-400 mx-auto" />
        <div className="space-y-1 max-w-md mx-auto">
          <h2 className="text-lg font-semibold text-white">Profil &amp; Riwayat Pecatur</h2>
          <p className="text-sm text-slate-400">
            Masuk untuk melacak ELO Anda, membuka lencana pencapaian, serta meninjau ulang analisis
            seluruh pertandingan Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Masuk dengan Google
        </button>
      </div>
    );
  }

  const winRate =
    profile.gamesPlayed > 0 ? Math.round((profile.wins / profile.gamesPlayed) * 100) : 0;
  const unlockedSet = new Set(profile.achievements || []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (nameInput.trim().length < 2) return;
    setSaving(true);
    try {
      await onUpdateIdentity(nameInput, bioInput);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Identity & KPI Strip */}
      <div className="bg-[#161B22] border border-white/10 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-white/10"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#212832] border border-white/10 flex items-center justify-center text-xl font-semibold text-white">
                {profile.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-2xl font-semibold text-white">{profile.displayName}</h1>
              <p className="text-sm text-slate-400 mt-0.5">{profile.bio || 'Pecatur aktif'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNameInput(profile.displayName);
                setBioInput(profile.bio);
                setEditing((v) => !v);
              }}
              className="px-3.5 py-2 rounded-lg bg-[#0E1116] hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
            >
              {editing ? 'Batal' : 'Ubah Profil'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 rounded-lg bg-[#0E1116] hover:bg-rose-500/20 border border-white/10 text-xs font-medium text-slate-300 hover:text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>

        {editing && (
          <form
            onSubmit={handleSave}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-4 border-t border-white/10"
          >
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              minLength={2}
              maxLength={40}
              placeholder="Nama tampilan"
              className="md:col-span-4 bg-[#0E1116] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={bioInput}
              onChange={(e) => setBioInput(e.target.value)}
              maxLength={200}
              placeholder="Bio singkat atau motto catur"
              className="md:col-span-6 bg-[#0E1116] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={saving}
              className="md:col-span-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10">
          <div>
            <span className="text-xs text-slate-400">ELO Saat Ini</span>
            <div className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums mt-0.5">
              {profile.elo}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Puncak: {profile.peakElo}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400">Total Pertandingan</span>
            <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-0.5">
              {profile.gamesPlayed}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {profile.wins}M · {profile.draws}S · {profile.losses}K
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400">Rasio Kemenangan</span>
            <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-0.5">
              {winRate}%
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Streak: {profile.winStreak}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400">Rating Puzzle</span>
            <div className="text-2xl font-mono font-semibold text-amber-400 tabular-nums mt-0.5">
              {profile.puzzleRating}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Terpecahkan: {profile.puzzlesSolved}
            </span>
          </div>
        </div>
      </div>

      {/* Achievements */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">Pencapaian Pemain</h2>
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {unlockedSet.size} / {ACHIEVEMENTS.length} Terbuka
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-xl border transition-colors ${
                  unlocked
                    ? 'bg-[#161B22] border-amber-500/40'
                    : 'bg-[#161B22]/50 border-white/10 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-sm font-semibold text-white">{ach.title}</span>
                  <span
                    className={`text-[11px] font-medium ${
                      unlocked ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    {unlocked ? 'Tercapai' : 'Terkunci'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{ach.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed Match History */}
      <div className="bg-[#161B22] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Riwayat Pertandingan Mendetail</h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {matches.length} pertandingan tersimpan
          </span>
        </div>

        {matches.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Belum ada riwayat pertandingan. Selesaikan pertandingan daring atau melawan bot untuk
            melihat catatan serta analisisnya di sini.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {matches.map((m) => {
              const amWhite = m.whiteId === profile.uid;
              const won =
                (m.winner === 'white' && amWhite) || (m.winner === 'black' && !amWhite);
              const drew = m.winner === 'draw';
              const opponentName = amWhite ? m.blackName : m.whiteName;
              const opponentElo = amWhite ? m.blackElo : m.whiteElo;
              const myDelta = amWhite ? m.eloDeltaWhite : m.eloDeltaBlack;
              const myAcc = amWhite ? m.accuracyWhite : m.accuracyBlack;

              return (
                <div
                  key={m.matchId}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span
                        className={`font-semibold ${
                          won
                            ? 'text-emerald-400'
                            : drew
                              ? 'text-slate-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {won ? 'Menang' : drew ? 'Seri' : 'Kalah'}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-white font-medium">
                        vs {opponentName} ({opponentElo})
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      Mode: {m.mode === 'online' ? 'Daring' : m.mode === 'friend' ? 'Teman' : 'Bot'}{' '}
                      · {m.movesSan.length} ply · {m.reason} · Akurasi {myAcc.toFixed(1)}%
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums ${
                        myDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {myDelta >= 0 ? `+${myDelta}` : myDelta} ELO
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAnalysis(m)}
                      className="px-3.5 py-2 rounded-lg bg-[#0E1116] hover:bg-emerald-600/20 border border-white/10 hover:border-emerald-500/50 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                      Buka Analisis
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
