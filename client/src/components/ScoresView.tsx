import { Flame, Heart, Star, Trophy } from 'lucide-react';
import type { GameInfo, OpponentStats, ScoreRow } from '../types';

const STREAK_TEXT = { win: 'win', loss: 'loss', draw: 'draw' } as const;

export function ScoresView({ games, scores, stats }: { games: GameInfo[]; scores: ScoreRow[]; stats: OpponentStats[] }) {
  const gameName = (id: string) => {
    const g = games.find((x) => x.id === id);
    return g ? `${g.emoji} ${g.name}` : id;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h2 className="font-display text-2xl font-bold">Your Story Together</h2>

      {stats.length === 0 && scores.length === 0 && (
        <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-8 text-center text-sm text-[#9CA3BF]">
          Finish a competitive match with your partner or friends to start tracking streaks, favorites and lifetime wins here!
        </div>
      )}

      {stats.map((s) => {
        const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
        return (
          <section key={s.opponentId} aria-label={`Stats with ${s.opponentName}`} className="bg-[#1C2035] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-bold flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#F25F70] fill-[#F25F70]" aria-hidden /> You & {s.opponentName}
              </h3>
              <span className="text-xs text-[#9CA3BF]">
                {s.thisYear} matches this year · last played {new Date(s.lastPlayed).toLocaleDateString()}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Matches" value={String(s.played)} />
              <Stat label="Your record" value={`${s.wins}W · ${s.losses}L · ${s.draws}D`} hint={`${winRate}% wins`} />
              <Stat
                label="Current streak"
                icon={<Flame className="w-3.5 h-3.5 text-[#FB923C]" aria-hidden />}
                value={s.currentStreak ? `${s.currentStreak.count} ${STREAK_TEXT[s.currentStreak.result]}${s.currentStreak.count > 1 ? (s.currentStreak.result === 'loss' ? 'es' : 's') : ''}` : '—'}
              />
              <Stat label="Best win streak" icon={<Trophy className="w-3.5 h-3.5 text-[#F5B749]" aria-hidden />} value={String(s.bestWinStreak)} />
            </div>
            {s.favoriteGame && (
              <div className="flex items-center gap-2 text-sm">
                <Star className="w-4 h-4 text-[#F5B749] fill-[#F5B749]" aria-hidden />
                Your favorite together: <strong>{gameName(s.favoriteGame.gameId)}</strong>
                <span className="text-[#9CA3BF] text-xs">({s.favoriteGame.played} matches)</span>
              </div>
            )}
          </section>
        );
      })}

      {scores.length > 0 && (
        <section className="space-y-2.5" aria-label="Head-to-head by game">
          <h3 className="font-display text-lg font-bold">Head-to-Head by Game</h3>
          {scores.map((s) => (
            <div key={`${s.game_id}-${s.opponent_id}`} className="bg-[#1C2035] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm">
                  {gameName(s.game_id)} vs {s.opponent_name}
                </div>
                <div className="text-xs text-[#9CA3BF]">@{s.opponent_username}</div>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="text-[#4FD1A5]">{s.wins}W</span>
                <span className="text-[#F25F70]">{s.losses}L</span>
                <span className="text-[#9CA3BF]">{s.draws}D</span>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, hint, icon }: { label: string; value: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="bg-[#131624] rounded-xl p-3">
      <div className="text-[11px] text-[#9CA3BF] flex items-center gap-1">
        {icon}
        {label}
      </div>
      <div className="text-sm font-bold mt-1">{value}</div>
      {hint && <div className="text-[11px] text-[#9CA3BF]">{hint}</div>}
    </div>
  );
}
