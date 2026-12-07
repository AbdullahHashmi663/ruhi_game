import { useState } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { card, nameOf, partnerOf, primaryBtn } from './shared';

export default function LoveLetters({ gameState, userId, members, onAction }: ExtraGameProps) {
  const [text, setText] = useState('');
  const myTurn = gameState.players.length < 2 || gameState.players[gameState.turnIndex] === userId;
  const partner = partnerOf(gameState, userId);
  const myGuess = gameState.guesses?.[userId];

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex justify-between items-center text-xs">
        <span className="text-[#9CA3BF]">
          Sentences: {gameState.sentences.length}/{gameState.players.length * 4}
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-[#F25F70]/15 text-[#F25F70] font-semibold">
          🤫 Your secret word: <strong>{gameState.mySecretWord}</strong>
        </span>
      </div>

      <article className={`${card} font-serif leading-relaxed space-y-2`} aria-label="Your story">
        <p className="italic text-[#9CA3BF]">{gameState.opener}</p>
        {gameState.sentences.map((s: { by: number; text: string }, i: number) => (
          <p key={i}>
            <span className={s.by === userId ? 'text-[#F5B749]' : 'text-[#60A5FA]'}>{s.text}</span>
          </p>
        ))}
      </article>

      {gameState.phase === 'write' && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!myTurn || text.trim().length < 3) return;
            onAction({ type: 'add-sentence', text: text.trim() });
            setText('');
          }}
        >
          <label htmlFor="story-line" className="sr-only">
            Next sentence
          </label>
          <input
            id="story-line"
            value={text}
            maxLength={160}
            disabled={!myTurn}
            onChange={(e) => setText(e.target.value)}
            placeholder={myTurn ? 'Add the next sentence… sneak your word in!' : `${nameOf(members, gameState.players[gameState.turnIndex], userId)} is writing…`}
            className="flex-1 px-3 py-2 rounded-xl bg-[#131624] border border-white/10 text-sm disabled:opacity-50"
          />
          <button type="submit" disabled={!myTurn} className={primaryBtn}>
            Add
          </button>
        </form>
      )}

      {gameState.phase === 'guess' && (
        <div className={card}>
          <h3 className="text-sm font-semibold mb-2">Which word was {nameOf(members, partner, userId)} sneaking in?</h3>
          {myGuess ? (
            <p className="text-sm text-[#4FD1A5]">You guessed “{myGuess}”. Waiting for your partner…</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {gameState.myOptions.map((w: string) => (
                <button key={w} type="button" onClick={() => onAction({ type: 'guess', word: w })} className="py-2 rounded-xl bg-white/8 hover:bg-[#F25F70] text-sm font-semibold cursor-pointer">
                  {w}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {gameState.phase === 'reveal' && gameState.scores && (
        <div className="grid sm:grid-cols-2 gap-3">
          {gameState.players.map((p: number) => {
            const s = gameState.scores[p];
            return (
              <div key={p} className={card}>
                <div className="font-semibold text-sm">
                  {nameOf(members, p, userId)}: “{gameState.secretWords[p]}”
                </div>
                <ul className="text-xs mt-2 space-y-0.5">
                  <li>{s.sneaked ? '✅ Snuck it in' : '❌ Never used it'}</li>
                  <li>{s.spotted ? '👀 Partner spotted it' : '🥷 Went unnoticed'}</li>
                  <li>{s.guessedRight ? '🎯 Guessed partner’s word' : '🙈 Missed partner’s word'}</li>
                </ul>
                <div className="text-lg font-bold mt-1">{s.total} pts</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
