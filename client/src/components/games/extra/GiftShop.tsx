import { useEffect, useState } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { card, nameOf, partnerOf, primaryBtn, secondaryBtn } from './shared';

export default function GiftShop({ gameState, userId, members, onAction }: ExtraGameProps) {
  const [picked, setPicked] = useState<number[]>([]);
  const partner = partnerOf(gameState, userId) ?? userId;
  const shop: { id: number; emoji: string; name: string; price: number }[] = gameState.shop;
  const item = (id: number) => shop.find((s) => s.id === id)!;
  const spent = picked.reduce((t, id) => t + item(id).price, 0);

  useEffect(() => setPicked([]), [gameState.phase, gameState.round]);

  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const locked = gameState.lockedIn?.[userId];
  const need = gameState.partnerGiftCount;

  if (gameState.phase === 'reveal') {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          {gameState.players.map((p: number) => {
            const giver = gameState.players.find((x: number) => x !== p) ?? p;
            return (
              <div key={p} className={card}>
                <div className="text-sm font-semibold mb-2">
                  {nameOf(members, giver, userId)} bought for {nameOf(members, p, userId)}:
                </div>
                <ul className="space-y-1 text-sm">
                  {gameState.baskets[giver].map((id: number) => (
                    <li key={id}>
                      {gameState.guesses[p].includes(id) ? '✅' : '🎁'} {item(id).emoji} {item(id).name}
                    </li>
                  ))}
                </ul>
                <div className="text-xs text-[#9CA3BF] mt-2">
                  {nameOf(members, p, userId)} read {gameState.scores[p]} right · total {gameState.totals[p]}
                </div>
              </div>
            );
          })}
        </div>
        <button type="button" className={secondaryBtn} onClick={() => onAction({ type: 'next-round' })}>
          New shop, new round
        </button>
      </div>
    );
  }

  const shopping = gameState.phase === 'shop';
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="text-center text-sm">
        {shopping ? (
          <>
            Secretly pick 1-5 gifts for <strong>{nameOf(members, partner, userId)}</strong>. Budget: {gameState.budget} 🪙 · spent{' '}
            <span className={spent > gameState.budget ? 'text-[#F25F70] font-bold' : 'font-bold'}>{spent}</span>
          </>
        ) : (
          <>
            Which {need} gift{need > 1 ? 's' : ''} did <strong>{nameOf(members, partner, userId)}</strong> pick for you?
          </>
        )}
      </div>
      {locked ? (
        <p className="text-center text-[#4FD1A5] text-sm">Locked in! Waiting for your partner…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {shop.map((s) => {
              const on = picked.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.id)}
                  className={`p-3 rounded-xl text-left border transition cursor-pointer ${on ? 'bg-[#F25F70]/20 border-[#F25F70]' : 'bg-[#131624] border-white/10 hover:border-white/25'}`}
                >
                  <div className="text-2xl" aria-hidden>
                    {s.emoji}
                  </div>
                  <div className="text-xs font-semibold">{s.name}</div>
                  {shopping && <div className="text-[11px] text-[#F5B749]">{s.price} 🪙</div>}
                </button>
              );
            })}
          </div>
          <div className="text-center">
            <button
              type="button"
              className={primaryBtn}
              disabled={shopping ? picked.length < 1 || picked.length > 5 || spent > gameState.budget : picked.length !== need}
              onClick={() => onAction({ type: shopping ? 'buy' : 'guess', items: picked })}
            >
              {shopping ? 'Wrap these gifts 🎀' : 'Lock in my guess'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
