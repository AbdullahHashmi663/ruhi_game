import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ExtraGameProps } from '../GameRenderer';
import { card, nameOf, primaryBtn, secondaryBtn } from './shared';

export default function MemoryLane({ gameState, userId, members, onAction }: ExtraGameProps) {
  const [text, setText] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const memories: { id: string; text: string; by: number }[] = gameState.memories;
  const byId = (id: string) => memories.find((m) => m.id === id);
  const myCount = memories.filter((m) => m.by === userId).length;
  const myOrder = gameState.orders?.[userId];

  useEffect(() => {
    if (gameState.phase === 'order') setOrder(memories.map((m) => m.id));
  }, [gameState.phase, gameState.round]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (i: number, d: number) =>
    setOrder((o) => {
      const next = [...o];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="text-center text-xs text-[#9CA3BF]">
        Round {gameState.round}
        {gameState.history.length > 0 && ` · past sync: ${gameState.history.map((h: number) => `${h}%`).join(', ')}`}
      </div>

      {gameState.phase === 'collect' && (
        <div className={card}>
          <h3 className="font-semibold text-sm mb-1">Add 2 memories you share</h3>
          <p className="text-xs text-[#9CA3BF] mb-3">Short and sweet, like “our first road trip” or “the night the pasta exploded”.</p>
          <ul className="space-y-1.5 mb-3">
            {memories.map((m) => (
              <li key={m.id} className="text-sm bg-[#1C2035] rounded-lg px-3 py-2">
                📌 {m.text} <span className="text-[11px] text-[#9CA3BF]">({nameOf(members, m.by, userId)})</span>
              </li>
            ))}
          </ul>
          {myCount < 2 ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim().length < 2) return;
                onAction({ type: 'add-memory', text: text.trim() });
                setText('');
              }}
            >
              <label htmlFor="memory-text" className="sr-only">
                Memory
              </label>
              <input id="memory-text" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} placeholder={`Memory ${myCount + 1} of 2`} className="flex-1 px-3 py-2 rounded-xl bg-[#1C2035] border border-white/10 text-sm" />
              <button type="submit" className={primaryBtn}>
                Add
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#4FD1A5]">Waiting for your partner’s memories…</p>
          )}
        </div>
      )}

      {gameState.phase === 'order' && (
        <div className={card}>
          <h3 className="font-semibold text-sm mb-3">Put them in order: oldest at the top</h3>
          {Array.isArray(myOrder) ? (
            <p className="text-sm text-[#4FD1A5]">Locked in! Waiting for your partner’s timeline…</p>
          ) : (
            <>
              <ol className="space-y-1.5 mb-3">
                {order.map((id, i) => (
                  <li key={id} className="flex items-center gap-2 bg-[#1C2035] rounded-lg px-3 py-2 text-sm">
                    <span className="text-[#9CA3BF] w-4">{i + 1}.</span>
                    <span className="flex-1">{byId(id)?.text}</span>
                    <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 rounded disabled:opacity-20 hover:bg-white/10 cursor-pointer">
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button type="button" aria-label="Move later" disabled={i === order.length - 1} onClick={() => move(i, 1)} className="p-1 rounded disabled:opacity-20 hover:bg-white/10 cursor-pointer">
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ol>
              <button type="button" className={primaryBtn} onClick={() => onAction({ type: 'submit-order', order })}>
                Lock in my timeline
              </button>
            </>
          )}
        </div>
      )}

      {gameState.phase === 'reveal' && gameState.result && (
        <div className={`${card} space-y-3`}>
          <div className="text-center">
            <div className="text-4xl font-display font-bold">{gameState.result.syncPercent}%</div>
            <div className="text-xs text-[#9CA3BF]">
              in sync · {gameState.result.exact}/{memories.length} in exactly the same spot
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {gameState.players.map((p: number) => (
              <div key={p}>
                <div className="font-semibold mb-1">{nameOf(members, p, userId)}</div>
                <ol className="space-y-1">
                  {(gameState.orders[p] || []).map((id: string, i: number) => (
                    <li key={id} className="bg-[#1C2035] rounded px-2 py-1">
                      {i + 1}. {byId(id)?.text}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
          <button type="button" className={secondaryBtn} onClick={() => onAction({ type: 'next-round' })}>
            Another round
          </button>
        </div>
      )}
    </div>
  );
}
