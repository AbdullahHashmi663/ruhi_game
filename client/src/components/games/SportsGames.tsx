import React, { useState } from 'react';
import { playTone } from '../../lib/api';
import type { RoomMember } from '../../types';

interface Props {
  gameState: any;
  userId: number;
  members: RoomMember[];
  onAction: (action: any) => void;
}

export function SportsGamesView({ gameState, userId, members, onAction }: Props) {
  const [lane, setLane] = useState<'left' | 'center' | 'right'>('center');
  const [shot, setShot] = useState<'drop' | 'clear' | 'smash'>('smash');

  const getName = (id: number) => members.find((m) => m.id === id)?.display_name || `Player ${id}`;
  const gameId = gameState.gameId;

  // 23. BADMINTON SMASH
  if (gameId === 'badminton') {
    const myPick = gameState.picks?.[userId];
    const p0 = gameState.players[0];
    const p1 = gameState.players[1];
    const isServer = gameState.players[gameState.serverIndex] === userId;

    return (
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center justify-between bg-[#131624] px-4 py-3 rounded-xl border border-white/10 text-sm">
          <span className="font-bold text-[#F25F70]">
            {getName(p0)}: {gameState.scores[0]}
          </span>
          <span className="text-xs text-[#9CA3BF]">First to {gameState.targetScore} • Rally {gameState.rallyCount}</span>
          <span className="font-bold text-[#4FD1A5]">
            {p1 ? getName(p1) : 'Bot'}: {gameState.scores[1]}
          </span>
        </div>

        {/* Badminton Court Visual */}
        <div className="relative bg-[#14532D] border-2 border-white/40 rounded-2xl p-4 h-44 flex flex-col justify-between overflow-hidden">
          <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-white/70">
            <span>Left</span>
            <span>Center</span>
            <span>Right</span>
          </div>
          {/* Net */}
          <div className="border-t-2 border-dashed border-white/70 relative flex items-center justify-center">
            <span
              className="absolute text-2xl transition-all duration-300"
              style={{
                left:
                  gameState.shuttlePos?.lane === 'left'
                    ? '18%'
                    : gameState.shuttlePos?.lane === 'right'
                    ? '78%'
                    : '48%',
                top: gameState.shuttlePos?.side === 0 ? '14px' : '-38px',
              }}
            >
              🏸
            </span>
          </div>
          <div className="text-center text-xs text-white/90 font-semibold">
            {isServer ? 'Your Serve / Attack!' : 'Defend & Counter-Smash!'}
          </div>
        </div>

        {gameState.lastPlay && (
          <div className="p-3 rounded-xl bg-[#131624] border border-[#F5B749]/35 text-center text-xs text-[#F5B749]">
            {gameState.lastPlay.summary}
          </div>
        )}

        {!gameState.winner && (
          myPick ? (
            <div className="text-center text-sm text-[#4FD1A5] py-3">
              Shot locked! Waiting for opponent’s return...
            </div>
          ) : (
            <div className="bg-[#131624] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="text-xs text-[#9CA3BF] text-center">
                1. Pick Court Lane • 2. Pick Shot (Smash &gt; Clear &gt; Drop &gt; Smash)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['left', 'center', 'right'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLane(l)}
                    className={`py-2 rounded-xl text-xs font-bold uppercase border cursor-pointer ${
                      lane === l ? 'bg-[#4FD1A5]/25 border-[#4FD1A5] text-[#4FD1A5]' : 'bg-[#1C2035] border-white/10'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'drop', label: 'Drop 🪶' },
                  { id: 'clear', label: 'Clear 🌈' },
                  { id: 'smash', label: 'Smash ⚡' },
                ] as const).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setShot(s.id)}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      shot === s.id ? 'bg-[#F5B749]/25 border-[#F5B749] text-[#F5B749]' : 'bg-[#1C2035] border-white/10'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  playTone(620, 0.07);
                  onAction({ lane, shot });
                }}
                className="w-full py-2.5 rounded-xl bg-[#F25F70] text-white font-bold text-sm cursor-pointer"
              >
                Hit Shuttlecock! 🏸
              </button>
            </div>
          )
        )}
      </div>
    );
  }

  // 24. FOOTBALL PENALTY SHOOTOUT
  if (gameId === 'football') {
    const myPick = gameState.picks?.[userId];
    const p0 = gameState.players[0];
    const p1 = gameState.players[1];
    const isKicker = gameState.players[gameState.kickerIndex] === userId;

    const zones = [
      { id: 'tl', label: 'Top Left' },
      { id: 'tc', label: 'Top Center' },
      { id: 'tr', label: 'Top Right' },
      { id: 'bl', label: 'Bottom Left' },
      { id: 'br', label: 'Bottom Right' },
    ];

    return (
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center justify-between bg-[#131624] px-4 py-3 rounded-xl border border-white/10 text-sm">
          <div className="font-bold text-[#F25F70]">
            {getName(p0)}: {gameState.scores[0]}{' '}
            <span className="text-xs">{gameState.history[0].map((h: string) => (h === 'goal' ? '⚽' : '🧤')).join('')}</span>
          </div>
          <span className="text-xs text-[#9CA3BF]">Round {gameState.round}/{gameState.maxRounds}</span>
          <div className="font-bold text-[#4FD1A5]">
            {p1 ? getName(p1) : 'Keeper'}: {gameState.scores[1]}{' '}
            <span className="text-xs">{gameState.history[1].map((h: string) => (h === 'goal' ? '⚽' : '🧤')).join('')}</span>
          </div>
        </div>

        <div className="text-center text-sm font-bold text-[#F5B749]">
          {isKicker ? '⚽ You are the STRIKER — pick where to shoot!' : '🧤 You are the GOALKEEPER — pick where to dive!'}
        </div>

        {gameState.lastKick && (
          <div
            className={`p-3 rounded-xl text-center text-xs font-bold border ${
              gameState.lastKick.saved
                ? 'bg-[#60A5FA]/15 border-[#60A5FA]/40 text-[#60A5FA]'
                : 'bg-[#4FD1A5]/15 border-[#4FD1A5]/40 text-[#4FD1A5]'
            }`}
          >
            {gameState.lastKick.summary}
          </div>
        )}

        {/* Goal Net Target Grid */}
        <div className="bg-[#14532D] border-4 border-white/80 border-b-0 rounded-t-2xl p-4 space-y-3">
          {myPick ? (
            <div className="py-10 text-center text-sm text-white font-semibold">
              {isKicker ? 'Shot aimed! Waiting for keeper to dive...' : 'Dive locked! Waiting for striker to shoot...'}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {zones.slice(0, 3).map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    playTone(400, 0.08);
                    onAction({ zone: z.id });
                  }}
                  className="py-6 rounded-xl bg-black/25 hover:bg-[#F5B749]/35 border border-white/25 text-xs font-bold text-white transition cursor-pointer"
                >
                  {z.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  playTone(400, 0.08);
                  onAction({ zone: 'bl' });
                }}
                className="py-6 rounded-xl bg-black/25 hover:bg-[#F5B749]/35 border border-white/25 text-xs font-bold text-white transition cursor-pointer"
              >
                Bottom Left
              </button>
              <div className="flex items-center justify-center text-3xl select-none">🥅</div>
              <button
                type="button"
                onClick={() => {
                  playTone(400, 0.08);
                  onAction({ zone: 'br' });
                }}
                className="py-6 rounded-xl bg-black/25 hover:bg-[#F5B749]/35 border border-white/25 text-xs font-bold text-white transition cursor-pointer"
              >
                Bottom Right
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 25. CRICKET SUPER OVER
  if (gameId === 'cricket') {
    const myPick = gameState.picks?.[userId];
    const p0 = gameState.players[0];
    const p1 = gameState.players[1];
    const batId = gameState.players[gameState.batterIndex];
    const isBatter = batId === userId;

    return (
      <div className="max-w-xl mx-auto space-y-4">
        {/* Broadcast Scoreboard */}
        <div className="bg-[#131624] border border-white/10 rounded-2xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-[#9CA3BF]">Innings {gameState.innings} of 2 • Batting: {getName(batId)}</div>
              <div className="font-display text-3xl font-bold text-[#F5B749]">
                {gameState.runs[gameState.batterIndex]}/{gameState.wickets}{' '}
                <span className="text-sm font-sans text-[#9CA3BF]">
                  ({gameState.ballsBowled}/{gameState.maxBalls} balls)
                </span>
              </div>
            </div>
            {gameState.target !== null && (
              <div className="text-right">
                <div className="text-xs text-[#9CA3BF]">Target</div>
                <div className="text-xl font-bold text-[#4FD1A5]">{gameState.target} runs</div>
                <div className="text-[11px] text-[#9CA3BF]">
                  Need {Math.max(0, gameState.target - gameState.runs[gameState.batterIndex])} off{' '}
                  {gameState.maxBalls - gameState.ballsBowled}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 pt-1">
            {Array.from({ length: gameState.maxBalls }).map((_, idx) => {
              const val = gameState.ballLog[idx];
              return (
                <span
                  key={idx}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                    val === 'W'
                      ? 'bg-[#F25F70] border-[#F25F70] text-white'
                      : val === '6' || val === '4'
                      ? 'bg-[#F5B749] border-[#F5B749] text-[#131624]'
                      : val
                      ? 'bg-[#252A44] border-white/20 text-white'
                      : 'bg-transparent border-white/10 text-[#9CA3BF]/40'
                  }`}
                >
                  {val || '•'}
                </span>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] text-[#9CA3BF] pt-1">
            <span>{getName(p0)}: {gameState.runs[0]} runs</span>
            <span>{p1 ? getName(p1) : 'Bowler'}: {gameState.runs[1]} runs</span>
          </div>
        </div>

        {gameState.lastBall && (
          <div
            className={`p-3 rounded-xl text-center text-xs font-bold border ${
              gameState.lastBall.out
                ? 'bg-[#F25F70]/20 border-[#F25F70]/50 text-[#F25F70]'
                : 'bg-[#4FD1A5]/15 border-[#4FD1A5]/40 text-[#4FD1A5]'
            }`}
          >
            🏏 {gameState.lastBall.summary} (Batter: {gameState.lastBall.batNum} vs Bowler: {gameState.lastBall.bowlNum})
          </div>
        )}

        {!gameState.winner && !gameState.isDraw && (
          <div className="bg-[#131624] border border-white/10 rounded-2xl p-4 space-y-3 text-center">
            <div className="text-xs font-semibold text-[#F5F3EE]">
              {isBatter
                ? '🏏 You are BATTING — pick runs (1–6). Avoid matching the bowler!'
                : '⚾ You are BOWLING — guess the batter’s number (1–6) to take a wicket!'}
            </div>
            {myPick ? (
              <div className="py-3 text-sm text-[#4FD1A5]">Locked in {myPick}! Waiting for opponent...</div>
            ) : (
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      playTone(460 + num * 40, 0.06);
                      onAction({ num });
                    }}
                    className="aspect-square rounded-xl bg-[#252A44] hover:bg-[#F5B749] hover:text-[#131624] font-display text-2xl font-bold border border-white/10 transition cursor-pointer"
                  >
                    {num}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return null;
}
