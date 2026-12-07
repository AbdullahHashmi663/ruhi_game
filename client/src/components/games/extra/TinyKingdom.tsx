import type { ExtraGameProps } from '../GameRenderer';
import { playTone } from '../../../lib/api';
import { nameOf } from './shared';

const TILES: Record<string, { emoji: string; name: string; rule: string }> = {
  house: { emoji: '🏠', name: 'House', rule: '1 pt, +1 for each tree next to it' },
  tree: { emoji: '🌳', name: 'Tree', rule: '1 pt' },
  well: { emoji: '⛲', name: 'Well', rule: '2 pts for each house next to it' },
  market: { emoji: '🏪', name: 'Market', rule: '3 pts if next to 2+ different tile types' },
  castle: { emoji: '🏰', name: 'Castle', rule: '1 pt per house in its row and column' },
};
const STARS = [35, 45, 55];

export default function TinyKingdom({ gameState, userId, members, onAction }: ExtraGameProps) {
  const solo = gameState.players.length < 2;
  const myTurn = solo || gameState.players[gameState.turnIndex] === userId;
  const [next, after] = gameState.nextTiles || [];
  const score = gameState.score;

  return (
    <div className="grid md:grid-cols-[1fr_240px] gap-5 items-start">
      <div className="space-y-3">
        <div role="grid" aria-label="Kingdom" className="grid grid-cols-5 gap-1.5 max-w-[360px] mx-auto bg-[#2D6A4F]/40 p-2 rounded-2xl border border-[#4FD1A5]/20">
          {gameState.grid.map((row: (string | null)[], r: number) =>
            row.map((t, c) => {
              const isLast = gameState.lastPlaced?.r === r && gameState.lastPlaced?.c === c;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={Boolean(t) || !myTurn || gameState.finished}
                  onClick={() => {
                    playTone(600, 0.05);
                    onAction({ type: 'place', r, c });
                  }}
                  aria-label={`Row ${r + 1}, column ${c + 1}: ${t ? TILES[t].name : 'empty'}`}
                  className={`aspect-square rounded-xl text-2xl sm:text-3xl flex items-center justify-center transition ${
                    t ? 'bg-[#1B4332]' : 'bg-[#1B4332]/40 hover:bg-[#40916C]/60 enabled:cursor-pointer'
                  } ${isLast ? 'ring-2 ring-[#F5B749]' : ''}`}
                >
                  {t ? TILES[t].emoji : ''}
                </button>
              );
            })
          )}
        </div>
        {!gameState.finished && (
          <p className="text-center text-sm">
            {myTurn ? (
              <>
                Place the <strong>{TILES[next]?.emoji} {TILES[next]?.name}</strong> anywhere.
              </>
            ) : (
              `${nameOf(members, gameState.players[gameState.turnIndex], userId)} is placing ${TILES[next]?.emoji}…`
            )}
            {after && <span className="text-xs text-[#9CA3BF]"> Then: {TILES[after].emoji}</span>}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <div className="bg-[#131624] rounded-2xl p-4 text-center">
          <div className="text-xs text-[#9CA3BF]">Kingdom score (together)</div>
          <div className="text-4xl font-display font-bold">{score.total}</div>
          <div className="text-xl" aria-label={`${score.stars} of 3 stars`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < score.stars ? '' : 'opacity-25'}>
                ⭐
              </span>
            ))}
          </div>
          <div className="text-[11px] text-[#9CA3BF]">Stars at {STARS.join(' / ')} · {gameState.tilesLeft} tiles left</div>
          {gameState.finished && <div className="mt-2 text-sm font-bold text-[#4FD1A5]">Kingdom complete! Restart to build another.</div>}
        </div>
        <ul className="bg-[#131624] rounded-2xl p-3 space-y-1.5 text-xs">
          {Object.entries(TILES).map(([id, t]) => (
            <li key={id} className="flex gap-2">
              <span aria-hidden>{t.emoji}</span>
              <span>
                <strong>{t.name}</strong> · {t.rule} <span className="text-[#9CA3BF]">({score.breakdown[id]} pts)</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
