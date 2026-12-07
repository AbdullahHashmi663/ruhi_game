import React, { Suspense, lazy, useEffect, useState } from 'react';
import { RotateCcw, Box, Grid2x2, Trophy, Undo2, Timer, History } from 'lucide-react';
import type { GameInfo, RoomMember, RoomState } from '../../types';
import { BoardGamesView } from './BoardGames';
import { CouplesGamesView } from './CouplesGames';
import { CreativeGamesView } from './CreativeGames';
import { SportsGamesView } from './SportsGames';

export interface ExtraGameProps {
  gameState: any;
  userId: number;
  members: RoomMember[];
  onAction: (action: any) => void;
}

// Newer games each live in their own file and load only when opened.
const EXTRA_GAMES: Record<string, React.LazyExoticComponent<React.ComponentType<ExtraGameProps>>> = {
  'pebble-duel': lazy(() => import('./extra/PebbleDuel')),
  'tiny-kingdom': lazy(() => import('./extra/TinyKingdom')),
  'two-keys': lazy(() => import('./extra/TwoKeys')),
  'memory-lane': lazy(() => import('./extra/MemoryLane')),
  'gift-shop': lazy(() => import('./extra/GiftShop')),
  'love-letters': lazy(() => import('./extra/LoveLetters')),
  'mirror-draw': lazy(() => import('./extra/MirrorDraw')),
  'sketch-telephone': lazy(() => import('./extra/SketchTelephone')),
  'hot-cold': lazy(() => import('./extra/HotCold')),
  'sync-tap': lazy(() => import('./extra/SyncTap')),
};

interface Props {
  gameInfo: GameInfo;
  gameState: any;
  room: RoomState;
  userId: number;
  isMyTurn: boolean;
  errorMsg: string | null;
  onAction: (action: any) => void;
  onReset: () => void;
  onUndoRequest: () => void;
  onUndoRespond: (accept: boolean) => void;
}

/** Counts down locally from the server's remaining time (immune to clock differences). */
function useCountdown(remainingMs: number | null) {
  const [left, setLeft] = useState<number | null>(remainingMs);
  useEffect(() => {
    if (remainingMs === null) {
      setLeft(null);
      return;
    }
    const deadline = Date.now() + remainingMs;
    setLeft(remainingMs);
    const id = setInterval(() => setLeft(Math.max(0, deadline - Date.now())), 250);
    return () => clearInterval(id);
  }, [remainingMs]);
  return left;
}

export function GameRenderer({ gameInfo, gameState, room, userId, isMyTurn, errorMsg, onAction, onReset, onUndoRequest, onUndoRespond }: Props) {
  const [use3D, setUse3D] = useState(false);
  const timeLeft = useCountdown(room.turnRemainingMs);
  const members = room.members;

  useEffect(() => {
    setUse3D(false);
  }, [gameInfo.id]);

  if (!gameState) {
    return <div className="p-8 text-center text-sm text-[#9CA3BF]">Loading game...</div>;
  }

  const getName = (id: number) => (id === userId ? 'You' : members.find((m) => m.id === id)?.display_name || `Player ${id}`);
  const turnUserId = gameState.players?.[gameState.turnIndex];
  const gameOver = Boolean(gameState.winner || gameState.isDraw);
  const Extra = EXTRA_GAMES[gameInfo.id];
  const isPlayer = gameState.players?.includes(userId);

  const announcement = gameOver
    ? gameState.isDraw
      ? 'The game is a draw.'
      : `${getName(gameState.winner)} ${gameState.winner === userId ? 'win' : 'wins'}${gameState.timedOut ? ' on time' : ''}.`
    : turnUserId !== undefined
      ? isMyTurn
        ? 'Your turn.'
        : `${getName(turnUserId)}’s turn.`
      : '';

  const seconds = timeLeft !== null ? Math.ceil(timeLeft / 1000) : null;
  const opponent = members.find((m) => m.id !== userId && gameState.players?.includes(m.id));

  return (
    <div
      className={`bg-[#1C2035] border rounded-2xl p-4 sm:p-6 space-y-5 transition-shadow ${
        isMyTurn ? 'border-[#F5B749]/70 shadow-[0_0_0_3px_rgba(245,183,73,0.18),0_0_32px_rgba(245,183,73,0.15)]' : 'border-white/10'
      }`}
    >
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/8">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
            <span aria-hidden>{gameInfo.emoji}</span>
            <span>{gameInfo.name}</span>
          </h2>
          <p className="text-xs text-[#9CA3BF] mt-0.5">{gameInfo.tagline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {room.series && opponent && (room.series.wins[userId] || room.series.wins[opponent.id] || room.series.draws) ? (
            <span className="px-2.5 py-1 rounded-lg bg-[#131624] border border-white/10 text-xs font-semibold" title="Series score for this game">
              Series: You {room.series.wins[userId] || 0} – {room.series.wins[opponent.id] || 0} {opponent.display_name}
            </span>
          ) : null}
          {gameInfo.has3D && (
            <button
              type="button"
              onClick={() => setUse3D((v) => !v)}
              aria-pressed={use3D}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                use3D ? 'bg-[#F5B749] text-[#131624] border-[#F5B749]' : 'bg-[#131624] text-[#F5F3EE] border-white/15 hover:border-white/30'
              }`}
            >
              {use3D ? <Grid2x2 className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
              {use3D ? '2D View' : '3D Board'}
            </button>
          )}
          {room.canUndo === userId && !room.undoRequestFrom && !gameOver && (
            <button
              type="button"
              onClick={onUndoRequest}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold transition cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" /> Ask to Undo
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            title="Start over. The other player moves first next time."
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>

      {/* Undo consent */}
      {room.undoRequestFrom && (
        <div role="alert" className="p-3 rounded-xl bg-[#60A5FA]/12 border border-[#60A5FA]/40 flex flex-wrap items-center justify-between gap-2 text-sm">
          {room.undoRequestFrom === userId ? (
            <span>Waiting for your partner to approve the undo…</span>
          ) : (
            <>
              <span>{getName(room.undoRequestFrom)} wants to take back their last move.</span>
              {isPlayer && (
                <span className="flex gap-2">
                  <button type="button" onClick={() => onUndoRespond(true)} className="px-3 py-1 rounded-lg bg-[#4FD1A5] text-[#131624] text-xs font-bold cursor-pointer">
                    Allow
                  </button>
                  <button type="button" onClick={() => onUndoRespond(false)} className="px-3 py-1 rounded-lg bg-white/10 text-xs font-semibold cursor-pointer">
                    No way
                  </button>
                </span>
              )}
            </>
          )}
        </div>
      )}

      {/* Turn / Winner Banner */}
      {gameOver ? (
        <div className="p-4 rounded-xl bg-[#4FD1A5]/15 border border-[#4FD1A5]/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-[#4FD1A5]">
            <Trophy className="w-5 h-5" aria-hidden />
            {gameState.isDraw ? 'It’s a Draw!' : `${getName(gameState.winner)} ${gameState.winner === userId ? 'Win' : 'Wins'}!`}
            {gameState.timedOut && <span className="text-xs font-semibold text-[#9CA3BF]">(time ran out)</span>}
          </div>
          <button type="button" onClick={onReset} className="px-4 py-1.5 rounded-lg bg-[#4FD1A5] text-[#131624] text-xs font-bold cursor-pointer">
            Rematch
          </button>
        </div>
      ) : (
        turnUserId !== undefined && (
          <div className="flex items-center justify-center gap-2">
            <span
              className={`px-3.5 py-1 rounded-full text-xs font-semibold border ${
                isMyTurn ? 'bg-[#F5B749]/20 border-[#F5B749]/50 text-[#F5B749]' : 'bg-[#131624] border-white/10 text-[#9CA3BF]'
              }`}
            >
              {isMyTurn ? 'Your Turn ✨' : `${getName(turnUserId)}’s Turn`}
            </span>
            {seconds !== null && (
              <span
                role="timer"
                aria-label={`${seconds} seconds left`}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                  seconds <= 10 ? 'bg-[#F25F70]/20 text-[#F25F70]' : 'bg-[#131624] text-[#F5F3EE]'
                }`}
              >
                <Timer className="w-3.5 h-3.5" aria-hidden /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </span>
            )}
          </div>
        )
      )}

      {errorMsg && (
        <div role="alert" className="text-center text-xs text-[#F25F70] bg-[#F25F70]/10 py-1.5 px-3 rounded-lg">
          {errorMsg}
        </div>
      )}

      {/* Active Game Surface */}
      <div>
        {Extra ? (
          <Suspense fallback={<div className="h-64 flex items-center justify-center text-sm text-[#9CA3BF]">Loading {gameInfo.name}…</div>}>
            <Extra gameState={gameState} userId={userId} members={members} onAction={onAction} />
          </Suspense>
        ) : (
          <>
            {gameInfo.category === 'board' && <BoardGamesView gameState={gameState} userId={userId} use3D={use3D} onAction={onAction} />}
            {gameInfo.category === 'couples' && <CouplesGamesView gameState={gameState} userId={userId} members={members} onAction={onAction} />}
            {gameInfo.category === 'creative' && <CreativeGamesView gameState={gameState} userId={userId} members={members} onAction={onAction} />}
            {gameInfo.category === 'sports' && <SportsGamesView gameState={gameState} userId={userId} members={members} onAction={onAction} />}
          </>
        )}
      </div>

      {/* Move history (public-move games only) */}
      {gameState.moveLog?.length > 0 && (
        <details className="group rounded-xl bg-[#131624] border border-white/8">
          <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold flex items-center gap-1.5 text-[#9CA3BF]">
            <History className="w-3.5 h-3.5" aria-hidden /> Move history ({gameState.moveLog.length})
          </summary>
          <ol className="max-h-40 overflow-y-auto px-3 pb-3 space-y-1 text-xs">
            {gameState.moveLog.map((m: { by: number; text: string }, i: number) => (
              <li key={i} className="flex gap-2">
                <span className="text-[#9CA3BF] tabular-nums w-6 text-right">{i + 1}.</span>
                <span className="font-semibold">{getName(m.by)}</span>
                <span>{m.text}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
