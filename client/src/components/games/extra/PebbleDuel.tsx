import type { ExtraGameProps } from '../GameRenderer';
import { playTone } from '../../../lib/api';
import { nameOf } from './shared';

const N = 5;
const OPPOSITE: Record<string, string> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const ARROW: Record<string, string> = { top: '↓', bottom: '↑', left: '→', right: '←' };
// Shape + color so the two sides are distinguishable without color vision.
const PEBBLE = [
  { cls: 'bg-[#F25F70]', mark: '●', name: 'coral circle' },
  { cls: 'bg-[#F5B749]', mark: '◆', name: 'gold diamond' },
];

export default function PebbleDuel({ gameState, userId, members, onAction }: ExtraGameProps) {
  const myIdx = gameState.players.indexOf(userId);
  const myTurn = gameState.players[gameState.turnIndex] === userId && !gameState.winner && !gameState.isDraw;
  const banned = gameState.lastPush ? { side: OPPOSITE[gameState.lastPush.side], line: gameState.lastPush.line } : null;
  const winCells = new Set((gameState.winLine || []).map(([r, c]: number[]) => `${r}-${c}`));

  const push = (side: string, line: number) => {
    playTone(420, 0.07, 'square');
    onAction({ type: 'push', side, line });
  };

  const arrow = (side: string, line: number) => {
    const isBanned = banned?.side === side && banned.line === line;
    const isLast = gameState.lastPush?.side === side && gameState.lastPush.line === line;
    return (
      <button
        key={`${side}-${line}`}
        type="button"
        disabled={!myTurn || isBanned}
        onClick={() => push(side, line)}
        aria-label={`Push in from the ${side}, ${side === 'top' || side === 'bottom' ? 'column' : 'row'} ${line + 1}${isBanned ? ' (blocked this turn)' : ''}`}
        className={`aspect-square rounded-lg text-sm font-bold transition cursor-pointer disabled:cursor-not-allowed ${
          isBanned ? 'opacity-20' : isLast ? 'bg-[#F25F70]/40 text-white' : 'bg-white/8 hover:bg-[#F25F70] disabled:hover:bg-white/8'
        } ${!myTurn ? 'opacity-40' : ''}`}
      >
        {ARROW[side]}
      </button>
    );
  };

  const cells = [];
  for (let gr = -1; gr <= N; gr++) {
    for (let gc = -1; gc <= N; gc++) {
      const corner = (gr === -1 || gr === N) && (gc === -1 || gc === N);
      if (corner) cells.push(<div key={`${gr}-${gc}`} />);
      else if (gr === -1) cells.push(arrow('top', gc));
      else if (gr === N) cells.push(arrow('bottom', gc));
      else if (gc === -1) cells.push(arrow('left', gr));
      else if (gc === N) cells.push(arrow('right', gr));
      else {
        const v = gameState.board[gr][gc];
        const p = v === null ? null : PEBBLE[v];
        cells.push(
          <div
            key={`${gr}-${gc}`}
            role="gridcell"
            aria-label={`Row ${gr + 1}, column ${gc + 1}: ${p ? p.name : 'empty'}`}
            className={`aspect-square rounded-xl bg-[#3A3350] flex items-center justify-center ${winCells.has(`${gr}-${gc}`) ? 'ring-2 ring-[#4FD1A5]' : ''}`}
          >
            {p && <div className={`w-4/5 h-4/5 rounded-full ${p.cls} flex items-center justify-center text-[#131624]/60 text-lg shadow-inner`}>{p.mark}</div>}
          </div>
        );
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-6 text-xs">
        {gameState.players.slice(0, 2).map((pid: number, i: number) => (
          <div key={pid} className="flex items-center gap-1.5">
            <span className={`w-4 h-4 rounded-full ${PEBBLE[i].cls} text-[9px] flex items-center justify-center text-[#131624]/70`}>{PEBBLE[i].mark}</span>
            <span className="font-semibold">{nameOf(members, pid, userId)}</span>
            <span className="text-[#9CA3BF]">captures {gameState.captures[i]}/5</span>
          </div>
        ))}
      </div>
      <div role="grid" aria-label="Pebble Duel board" className="grid grid-cols-7 gap-1.5 max-w-[380px] mx-auto bg-[#252A44] p-2 rounded-2xl border border-white/10">
        {cells}
      </div>
      <p className="text-center text-xs text-[#9CA3BF] max-w-md mx-auto">
        {myIdx >= 0 ? `You play ${PEBBLE[myIdx]?.name}s. ` : ''}Tap an arrow to slide a pebble in. The whole line shifts and the far pebble falls off (knocking off your partner’s pebbles
        counts as a capture). Four in a line or five captures wins. You can’t push straight back on the line your partner just pushed.
      </p>
    </div>
  );
}
