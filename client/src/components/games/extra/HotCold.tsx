import { useMemo } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { playTone } from '../../../lib/api';
import { nameOf, secondaryBtn } from './shared';

const N = 10;
const HEAT: Record<string, { color: string; label: string; emoji: string }> = {
  found: { color: 'bg-[#4FD1A5]', label: 'Found!', emoji: '💎' },
  burning: { color: 'bg-[#DC2626]', label: 'Burning', emoji: '🔥' },
  hot: { color: 'bg-[#F25F70]', label: 'Hot', emoji: '♨️' },
  warm: { color: 'bg-[#FB923C]', label: 'Warm', emoji: '🌤️' },
  cool: { color: 'bg-[#60A5FA]', label: 'Cool', emoji: '💧' },
  cold: { color: 'bg-[#1E3A8A]', label: 'Cold', emoji: '🧊' },
};

// Deterministic island terrain from the round's seed (purely cosmetic).
function terrain(seed: number) {
  let s = seed;
  const rand = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const bumps = Array.from({ length: 5 }, () => ({ r: 2 + rand() * 6, c: 2 + rand() * 6, h: 0.4 + rand() * 0.6 }));
  return Array.from({ length: N }, (_, r) =>
    Array.from({ length: N }, (_, c) => {
      const edge = Math.min(r, c, N - 1 - r, N - 1 - c) / 4;
      const h = bumps.reduce((m, b) => Math.max(m, b.h - Math.hypot(r - b.r, c - b.c) / 6), 0) + edge * 0.5 + rand() * 0.15;
      return h > 0.85 ? '⛰️' : h > 0.65 ? '🌲' : h > 0.45 ? '' : h > 0.3 ? 'sand' : 'water';
    })
  );
}

export default function HotCold({ gameState, userId, members, onAction }: ExtraGameProps) {
  const map = useMemo(() => terrain(gameState.mapSeed), [gameState.mapSeed]);
  const solo = gameState.players.length < 2;
  const hider = gameState.players[gameState.round % gameState.players.length];
  const seeker = solo ? hider : gameState.players[(gameState.round + 1) % 2];
  const iHide = hider === userId && gameState.phase === 'hide';
  const iSeek = seeker === userId && gameState.phase === 'seek';
  const guessAt = (r: number, c: number) => gameState.guesses.find((g: any) => g.r === r && g.c === c);
  const last = gameState.guesses[gameState.guesses.length - 1];

  const status =
    gameState.phase === 'hide'
      ? iHide
        ? 'Tap a spot to bury the treasure 💎'
        : `${nameOf(members, hider, userId)} is hiding the treasure…`
      : gameState.phase === 'seek'
        ? iSeek
          ? `Find it! ${gameState.guesses.length} guess${gameState.guesses.length === 1 ? '' : 'es'} so far`
          : `${nameOf(members, seeker, userId)} is searching (${gameState.guesses.length} guesses)…`
        : gameState.phase === 'round-over'
          ? `Found in ${gameState.results[seeker]} guesses. Now swap roles!`
          : 'Both hunts done!';

  return (
    <div className="space-y-3">
      <p className="text-center text-sm font-semibold" aria-live="polite">
        {status}
        {last && gameState.phase === 'seek' && (
          <span className="block text-xs text-[#9CA3BF]">
            Last: {HEAT[last.heat].emoji} {HEAT[last.heat].label}
            {last.trend && last.trend !== 'same' ? ` · ${last.trend}` : ''}
          </span>
        )}
      </p>
      <div role="grid" aria-label="Island map" className="grid grid-cols-10 gap-0.5 max-w-[420px] mx-auto p-1.5 rounded-2xl bg-[#1E3A8A]/60">
        {map.map((row, r) =>
          row.map((t, c) => {
            const g = guessAt(r, c);
            const treasure = gameState.treasure && gameState.treasure.r === r && gameState.treasure.c === c;
            const clickable = (iHide || iSeek) && !g;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={!clickable}
                onClick={() => {
                  playTone(iHide ? 300 : 520, 0.06);
                  onAction({ type: iHide ? 'hide' : 'seek', r, c });
                }}
                aria-label={`Row ${r + 1}, column ${c + 1}${g ? `: ${HEAT[g.heat].label}` : ''}${treasure ? ', treasure' : ''}`}
                className={`aspect-square rounded-[4px] text-[10px] sm:text-sm flex items-center justify-center ${
                  g ? HEAT[g.heat].color : t === 'water' ? 'bg-[#2563EB]/70' : t === 'sand' ? 'bg-[#E9C46A]' : 'bg-[#52B788]'
                } ${clickable ? 'hover:brightness-125 cursor-pointer' : ''}`}
              >
                {treasure ? '💎' : g ? HEAT[g.heat].emoji : t === 'water' || t === 'sand' ? '' : t}
              </button>
            );
          })
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2 text-[11px]">
        {Object.entries(HEAT).map(([k, h]) => (
          <span key={k} className="inline-flex items-center gap-1">
            <span className={`w-3 h-3 rounded-sm ${h.color}`} aria-hidden /> {h.emoji} {h.label}
          </span>
        ))}
      </div>
      {gameState.phase === 'round-over' && (
        <div className="text-center">
          <button type="button" className={secondaryBtn} onClick={() => onAction({ type: 'next-round' })}>
            Swap roles: new island
          </button>
        </div>
      )}
      {gameState.phase === 'done' && !solo && (
        <div className="text-center text-sm">
          {gameState.players.map((p: number) => `${nameOf(members, p, userId)}: ${gameState.results[p]} guesses`).join(' · ')}
        </div>
      )}
    </div>
  );
}
