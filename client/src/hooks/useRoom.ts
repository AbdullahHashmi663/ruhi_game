import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, FloatingReaction, InvitePayload, RoomState, User } from '../types';
import { playTone } from '../lib/api';

// Remembers the current room for this tab so a refresh or network drop rejoins automatically.
const ROOM_KEY = 'duoplay:room';

type JoinResult = { ok: boolean; error?: string };

/**
 * Owns everything about the private room: live state, reconnect/rejoin, notices and every room action.
 * onJoined runs after each successful join so the call layer can renegotiate.
 */
export function useRoom(socket: Socket | null, user: User | null, onJoined: () => void, onScoresChanged: () => void) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [gameState, setGameState] = useState<any>(null);
  const [gameError, setGameError] = useState<string | null>(null);
  const [connection, setConnection] = useState<'online' | 'reconnecting'>('online');
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingInvite, setPendingInvite] = useState<InvitePayload | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const chatOpenRef = useRef(false);

  const onJoinedRef = useRef(onJoined);
  onJoinedRef.current = onJoined;
  const onScoresRef = useRef(onScoresChanged);
  onScoresRef.current = onScoresChanged;

  const clearRoom = useCallback(() => {
    sessionStorage.removeItem(ROOM_KEY);
    setRoom(null);
    setGameState(null);
  }, []);

  useEffect(() => {
    if (!socket || !user) return;

    const joinCode = (code: string, fromInvite: boolean) => {
      socket.emit('room:join', { code }, (res: JoinResult) => {
        if (res?.ok) {
          onJoinedRef.current();
          return;
        }
        clearRoom();
        setNotice(fromInvite ? res?.error || 'Could not join room' : 'That room has closed.');
      });
    };

    // Fires on the first connection and after every reconnect.
    const onConnect = () => {
      setConnection('online');
      const codeFromUrl = new URLSearchParams(window.location.search).get('room');
      if (codeFromUrl) {
        window.history.replaceState({}, '', window.location.pathname);
        joinCode(codeFromUrl, true);
        return;
      }
      const saved = sessionStorage.getItem(ROOM_KEY);
      if (saved) joinCode(saved, false);
    };
    const onDisconnect = () => setConnection('reconnecting');
    const onState = ({ room: nextRoom, gameState: nextGame }: { room: RoomState; gameState: any }) => {
      sessionStorage.setItem(ROOM_KEY, nextRoom.code);
      setRoom(nextRoom);
      setGameState(nextGame);
      setGameError(null);
    };
    const onChat = (msg: ChatMessage) => {
      setRoom((prev) => (prev ? { ...prev, chat: [...prev.chat.slice(-80), msg] } : prev));
      if (!chatOpenRef.current && msg.sender_id !== user.id) setUnreadChat((n) => n + 1);
    };
    const onReaction = (r: FloatingReaction) => {
      setReactions((prev) => [...prev, r]);
      setTimeout(() => setReactions((prev) => prev.filter((item) => item.id !== r.id)), 2400);
    };
    const onInvited = (payload: InvitePayload) => {
      playTone(660, 0.12);
      setPendingInvite(payload);
    };
    const onClosed = ({ reason }: { reason: string }) => {
      clearRoom();
      setNotice(reason);
    };
    const onForfeit = ({ userId }: { userId: number }) => {
      setNotice(userId === user.id ? 'You forfeited the match.' : 'Your opponent forfeited, so the win is yours! 🏆');
      onScoresRef.current();
    };
    const onTimeout = ({ userId }: { userId: number }) => {
      setNotice(userId === user.id ? '⏰ Time ran out. That one goes to your partner.' : '⏰ Your opponent ran out of time. You win!');
      onScoresRef.current();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onState);
    socket.on('room:chat', onChat);
    socket.on('room:reaction', onReaction);
    socket.on('room:invited', onInvited);
    socket.on('room:closed', onClosed);
    socket.on('room:forfeit', onForfeit);
    socket.on('room:timeout', onTimeout);
    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onState);
      socket.off('room:chat', onChat);
      socket.off('room:reaction', onReaction);
      socket.off('room:invited', onInvited);
      socket.off('room:closed', onClosed);
      socket.off('room:forfeit', onForfeit);
      socket.off('room:timeout', onTimeout);
    };
  }, [clearRoom, socket, user]);

  // Leaving, resetting or switching mid-match counts as a forfeit on the server: warn first.
  const amInLiveMatch = Boolean(
    room?.matchInProgress && user && Array.isArray(gameState?.players) && gameState.players.slice(0, 2).includes(user.id)
  );
  const confirmForfeit = useCallback(
    (what: string) => !amInLiveMatch || window.confirm(`A match is in progress. ${what} now counts as a loss for you. Continue?`),
    [amInLiveMatch]
  );

  const createRoom = useCallback(
    (gameId: string) =>
      new Promise<JoinResult & { code?: string }>((resolve) => {
        if (!socket) return resolve({ ok: false, error: 'Not connected' });
        socket.emit('room:create', { gameId }, (res: JoinResult & { code?: string }) => {
          if (res?.ok) localStorage.setItem('duoplay:lastGame', gameId);
          resolve(res || { ok: false });
        });
      }),
    [socket]
  );

  const joinRoom = useCallback(
    (code: string) =>
      new Promise<JoinResult>((resolve) => {
        if (!socket) return resolve({ ok: false, error: 'Not connected' });
        socket.emit('room:join', { code }, (res: JoinResult) => {
          if (res?.ok) onJoinedRef.current();
          resolve(res || { ok: false });
        });
      }),
    [socket]
  );

  const leaveRoom = useCallback(
    (skipConfirm = false) => {
      if (!skipConfirm && !confirmForfeit('Leaving')) return false;
      socket?.emit('room:leave');
      clearRoom();
      return true;
    },
    [clearRoom, confirmForfeit, socket]
  );

  const switchGame = useCallback(
    (gameId: string) => {
      if (gameId === room?.activeGameId) return true;
      if (!confirmForfeit('Switching games')) return false;
      socket?.emit('room:switch-game', { gameId });
      localStorage.setItem('duoplay:lastGame', gameId);
      return true;
    },
    [confirmForfeit, room?.activeGameId, socket]
  );

  const sendAction = useCallback(
    (action: any) => {
      setGameError(null);
      socket?.emit('game:action', action, (res: any) => {
        if (res && !res.ok) setGameError(res.error || 'Invalid move');
        else if (res?.wrongGuess) setGameError(`"${res.wrongGuess}" is not the word. Keep trying!`);
      });
    },
    [socket]
  );

  const setChatOpen = useCallback((open: boolean) => {
    chatOpenRef.current = open;
    if (open) setUnreadChat(0);
  }, []);

  return {
    room,
    gameState,
    gameError,
    connection,
    notice,
    setNotice,
    pendingInvite,
    setPendingInvite,
    reactions,
    unreadChat,
    setChatOpen,
    amInLiveMatch,
    createRoom,
    joinRoom,
    leaveRoom,
    switchGame,
    sendAction,
    spin: () => confirmForfeit('Spinning a new game') && socket?.emit('room:spin-wheel'),
    rematch: () => confirmForfeit('Restarting') && socket?.emit('game:reset'),
    sendChat: (content: string) => socket?.emit('room:chat', { content }),
    sendReaction: (emoji: string) => socket?.emit('room:reaction', { emoji }),
    invite: (friendId: number) => socket?.emit('room:invite', { friendId }),
    setTimer: (seconds: number) => socket?.emit('room:set-timer', { seconds }),
    requestUndo: () => socket?.emit('room:undo-request'),
    respondUndo: (accept: boolean) => socket?.emit('room:undo-respond', { accept }),
  };
}

export type RoomApi = ReturnType<typeof useRoom>;
