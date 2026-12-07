import { useState } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { playTone } from '../../../lib/api';
import { card, nameOf, primaryBtn } from './shared';

export default function TwoKeys({ gameState, userId, members, onAction }: ExtraGameProps) {
  const [code, setCode] = useState('');
  const solo = gameState.players.length < 2;

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="flex justify-between text-xs text-[#9CA3BF]">
        <span>
          Vault {Math.min(gameState.vaultNumber, gameState.totalVaults)} of {gameState.totalVaults}
        </span>
        <span>🔓 Opened together: {gameState.opened}</span>
        <span>Attempts left: {'🔑'.repeat(gameState.attemptsLeft)}</span>
      </div>

      <div className={card}>
        <div className="text-xs font-semibold text-[#F5B749] mb-2">🗝️ Your secret clues {solo ? '(solo mode: all clues)' : '(only you can see these)'}</div>
        <ul className="space-y-2">
          {gameState.myClues.map((c: string, i: number) => (
            <li key={i} className="text-sm bg-[#1C2035] rounded-lg px-3 py-2">
              {c}
            </li>
          ))}
        </ul>
        {!solo && <p className="text-[11px] text-[#9CA3BF] mt-2">Your partner holds the other half. Read your clues out loud and work it out together!</p>}
      </div>

      {gameState.lastResult && (
        <div role="status" className={`text-center text-sm font-semibold ${gameState.lastResult.opened ? 'text-[#4FD1A5]' : 'text-[#F25F70]'}`}>
          {gameState.lastResult.opened ? `Vault opened! The code was ${gameState.lastResult.code}.` : `Locked out. The code was ${gameState.lastResult.code}.`}
        </div>
      )}

      {gameState.finished ? (
        <div className="text-center text-lg font-display font-bold">
          Heist complete: {gameState.opened}/{gameState.totalVaults} vaults cracked {gameState.opened >= 4 ? '🏆' : '💪'}
        </div>
      ) : (
        <form
          className="flex items-center justify-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length !== 4) return;
            playTone(500, 0.08);
            onAction({ type: 'try-code', code });
            setCode('');
          }}
        >
          <label htmlFor="vault-code" className="sr-only">
            Four digit code
          </label>
          <input
            id="vault-code"
            inputMode="numeric"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^1-9]/g, '').slice(0, 4))}
            placeholder="• • • •"
            className="w-36 text-center text-2xl tracking-[0.5em] font-mono px-3 py-2 rounded-xl bg-[#131624] border border-white/15"
          />
          <button type="submit" disabled={code.length !== 4} className={primaryBtn}>
            Try code
          </button>
        </form>
      )}

      {gameState.guesses.length > 0 && (
        <ul className="text-xs space-y-1 max-w-xs mx-auto">
          {gameState.guesses.map((g: any, i: number) => (
            <li key={i} className="flex justify-between bg-[#131624] rounded-lg px-3 py-1.5">
              <span className="font-mono tracking-widest">{g.code}</span>
              <span className="text-[#9CA3BF]">
                {nameOf(members, g.by, userId)} · {g.correct}/4 in the right spot
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
