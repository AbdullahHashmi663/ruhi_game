import { useEffect, useRef } from 'react';
import { playTone } from '../lib/api';

/** Returns whether it's my turn, and nudges me (sound, tab title, vibration) when my turn starts. */
export function useTurnAlerts(gameState: any, userId: number) {
  const isMyTurn = Boolean(
    gameState &&
      !gameState.winner &&
      !gameState.isDraw &&
      typeof gameState.turnIndex === 'number' &&
      gameState.players?.length > 1 &&
      gameState.players[gameState.turnIndex] === userId
  );
  const wasMyTurn = useRef(isMyTurn);
  const baseTitle = useRef(document.title);

  useEffect(() => {
    if (isMyTurn && !wasMyTurn.current) {
      playTone(740, 0.1, 'triangle');
      if (document.hidden) {
        document.title = '● Your turn · DuoPlay';
        navigator.vibrate?.(120);
      }
    }
    if (!isMyTurn) document.title = baseTitle.current;
    wasMyTurn.current = isMyTurn;
  }, [isMyTurn]);

  useEffect(() => {
    const restore = () => {
      if (!document.hidden) document.title = baseTitle.current;
    };
    document.addEventListener('visibilitychange', restore);
    return () => {
      document.removeEventListener('visibilitychange', restore);
      document.title = baseTitle.current;
    };
  }, []);

  return isMyTurn;
}
