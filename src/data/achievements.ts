import type { AchievementDef, PlayerProfile } from '../types/chess';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_match',
    title: 'Langkah Pertama',
    description: 'Menyelesaikan pertandingan catur pertama di Chezz.',
    tier: 'perunggu',
  },
  {
    id: 'first_win',
    title: 'Kemenangan Perdana',
    description: 'Meraih kemenangan pertama melawan bot atau pemain daring.',
    tier: 'perunggu',
  },
  {
    id: 'streak_3',
    title: 'Momentum Tak Terhentikan',
    description: 'Mencapai 3 kemenangan beruntun.',
    tier: 'perak',
  },
  {
    id: 'accuracy_90',
    title: 'Presisi Grandmaster',
    description: 'Menyelesaikan pertandingan dengan akurasi minimal 90%.',
    tier: 'emas',
  },
  {
    id: 'bot_master',
    title: 'Penakluk Master',
    description: 'Mengalahkan Bot tingkat Master Nasional atau Grandmaster.',
    tier: 'emas',
  },
  {
    id: 'puzzle_solver_5',
    title: 'Pemburu Taktik',
    description: 'Memecahkan minimal 5 teka-teki taktis.',
    tier: 'perunggu',
  },
  {
    id: 'puzzle_solver_10',
    title: 'Ahli Kombinasi',
    description: 'Memecahkan minimal 10 teka-teki taktis.',
    tier: 'perak',
  },
  {
    id: 'elo_1400',
    title: 'Penantang Klub',
    description: 'Menembus peringkat ELO 1400 atau lebih.',
    tier: 'emas',
  },
];

export function evaluateAchievements(
  profile: PlayerProfile,
  context?: { won?: boolean; accuracy?: number; beatMasterBot?: boolean }
): string[] {
  const unlocked = new Set(profile.achievements || []);
  if (profile.gamesPlayed >= 1) unlocked.add('first_match');
  if (profile.wins >= 1 || context?.won) unlocked.add('first_win');
  if (profile.winStreak >= 3) unlocked.add('streak_3');
  if (context?.accuracy !== undefined && context.accuracy >= 90) unlocked.add('accuracy_90');
  if (context?.beatMasterBot) unlocked.add('bot_master');
  if (profile.puzzlesSolved >= 5) unlocked.add('puzzle_solver_5');
  if (profile.puzzlesSolved >= 10) unlocked.add('puzzle_solver_10');
  if (profile.elo >= 1400 || profile.peakElo >= 1400) unlocked.add('elo_1400');
  return Array.from(unlocked).slice(0, 30);
}
