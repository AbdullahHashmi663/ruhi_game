import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from './lib/api';
import { applyTheme, getSavedThemeId } from './lib/themes';
import type { ChatMessage, Friend, GameInfo, OpponentStats, ScoreRow, User } from './types';
import { AuthScreen } from './components/AuthScreen';
import { AppHeader, type Tab } from './components/AppHeader';
import { FriendsPanel } from './components/FriendsPanel';
import { InviteToast } from './components/InviteToast';
import { LobbyView } from './components/LobbyView';
import { RoomView } from './components/RoomView';
import { ScoresView } from './components/ScoresView';
import { TotalChatPanel } from './components/TotalChatPanel';
import { VideoCallPiP } from './components/VideoCallPiP';
import { useRoom } from './hooks/useRoom';
import { useSocket } from './hooks/useSocket';
import { useWebRTC } from './hooks/useWebRTC';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState<Tab>('lobby');
  const [themeId, setThemeId] = useState<string>(() => getSavedThemeId());

  const [games, setGames] = useState<GameInfo[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [incoming, setIncoming] = useState<Friend[]>([]);
  const [outgoing, setOutgoing] = useState<Friend[]>([]);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [stats, setStats] = useState<OpponentStats[]>([]);
  const [globalMessages, setGlobalMessages] = useState<ChatMessage[]>([]);
  const [selectedDmFriend, setSelectedDmFriend] = useState<Friend | null>(null);
  const [dmMessages, setDmMessages] = useState<ChatMessage[]>([]);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(themeId);
  }, [themeId]);

  useEffect(() => {
    apiFetch<{ user: User }>('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
    apiFetch<{ games: GameInfo[] }>('/api/games')
      .then((d) => setGames(d.games))
      .catch(() => {});
  }, []);

  const refreshFriends = useCallback(async () => {
    try {
      const data = await apiFetch<{ friends: Friend[]; incoming: Friend[]; outgoing: Friend[] }>('/api/friends');
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch {
      // keep the last known list
    }
  }, []);

  const refreshScores = useCallback(async () => {
    try {
      const [s, st] = await Promise.all([
        apiFetch<{ scores: ScoreRow[] }>('/api/scores'),
        apiFetch<{ stats: OpponentStats[] }>('/api/stats'),
      ]);
      setScores(s.scores);
      setStats(st.stats);
    } catch {
      // keep the last known scores
    }
  }, []);

  const socket = useSocket(user?.id ?? null);
  // The room tells the call layer to renegotiate after every (re)join.
  const resetPeersRef = useRef<() => void>(() => {});
  const roomApi = useRoom(socket, user, () => resetPeersRef.current(), refreshScores);
  const { room } = roomApi;
  const webrtc = useWebRTC(socket, room?.code || null, user?.id || null, room?.members || []);
  resetPeersRef.current = webrtc.resetPeers;

  // Account-wide realtime data: presence, friends, total chat.
  useEffect(() => {
    if (!socket || !user) return;
    refreshFriends();
    refreshScores();
    apiFetch<{ messages: ChatMessage[] }>('/api/messages/global')
      .then((d) => setGlobalMessages(d.messages))
      .catch(() => {});

    const onPresence = () => refreshFriends();
    const onGlobal = (msg: ChatMessage) => setGlobalMessages((prev) => [...prev.slice(-120), msg]);
    socket.on('presence:update', onPresence);
    socket.on('friends:updated', onPresence);
    socket.on('chat:global', onGlobal);
    return () => {
      socket.off('presence:update', onPresence);
      socket.off('friends:updated', onPresence);
      socket.off('chat:global', onGlobal);
    };
  }, [refreshFriends, refreshScores, socket, user]);

  useEffect(() => {
    if (!selectedDmFriend || !user) return;
    apiFetch<{ messages: ChatMessage[] }>(`/api/messages/dm/${selectedDmFriend.id}`)
      .then((d) => setDmMessages(d.messages))
      .catch(() => {});
  }, [selectedDmFriend, user]);

  useEffect(() => {
    if (!socket || !selectedDmFriend) return;
    const onDm = (msg: ChatMessage) => {
      if (msg.sender_id === selectedDmFriend.id || msg.recipient_id === selectedDmFriend.id) {
        setDmMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    socket.on('chat:dm', onDm);
    return () => {
      socket.off('chat:dm', onDm);
    };
  }, [selectedDmFriend, socket]);

  // Entering a room (invite link, auto-rejoin, create) opens it; losing it returns to the lobby.
  const roomCode = room?.code ?? null;
  useEffect(() => {
    if (roomCode) setTab('room');
  }, [roomCode]);
  useEffect(() => {
    if (!room && tab === 'room') setTab('lobby');
  }, [room, tab]);

  const goToTab = (next: Tab) => {
    setTab(next);
    if (next === 'scores') refreshScores();
    if (next === 'friends') refreshFriends();
  };

  const joinByCode = async (code: string) => {
    setJoinError(null);
    const res = await roomApi.joinRoom(code);
    if (res.ok) setTab('room');
    else setJoinError(res.error || 'Could not join room');
  };

  const pickGame = async (gameId: string) => {
    if (room) {
      if (roomApi.switchGame(gameId)) setTab('room');
      return;
    }
    if ((await roomApi.createRoom(gameId)).ok) setTab('room');
  };

  const inviteFriend = async (friendId: number, gameId = 'tic-tac-toe') => {
    if (!room) {
      const res = await roomApi.createRoom(gameId);
      if (!res.ok) return;
      setTab('room');
    }
    roomApi.invite(friendId);
  };

  const handleLogout = async () => {
    if (room && !roomApi.leaveRoom()) return;
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
  };

  if (!authChecked) {
    return <div className="min-h-screen bg-[#131624] flex items-center justify-center text-sm text-[#9CA3BF]">Loading DuoPlay...</div>;
  }
  if (!user) return <AuthScreen onAuth={setUser} />;

  return (
    <div className="min-h-screen bg-[#131624] text-[#F5F3EE] flex flex-col safe-pad">
      <AppHeader
        user={user}
        tab={tab}
        roomCode={room?.code ?? null}
        incomingCount={incoming.length}
        themeId={themeId}
        onTab={goToTab}
        onTheme={setThemeId}
        onLogout={handleLogout}
      />

      {roomApi.connection === 'reconnecting' && (
        <div role="status" className="bg-[#F5B749]/15 border-b border-[#F5B749]/40 text-[#F5B749] text-xs font-semibold text-center py-2">
          Connection lost. Reconnecting… {room ? 'Your seat in the room is saved.' : ''}
        </div>
      )}
      {roomApi.notice && (
        <div role="status" className="bg-[#1C2035] border-b border-white/10 text-xs text-center py-2 flex items-center justify-center gap-2">
          <span>{roomApi.notice}</span>
          <button type="button" onClick={() => roomApi.setNotice(null)} aria-label="Dismiss" className="text-[#9CA3BF] hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {roomApi.pendingInvite && (
        <InviteToast
          invite={roomApi.pendingInvite}
          onJoin={() => {
            joinByCode(roomApi.pendingInvite!.roomCode);
            roomApi.setPendingInvite(null);
          }}
          onDismiss={() => roomApi.setPendingInvite(null)}
        />
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {/* The call floats above every tab and survives game switches. */}
        {room && (
          <VideoCallPiP
            user={user}
            members={room.members}
            localStream={webrtc.localStream}
            remoteStreams={webrtc.remoteStreams}
            micOn={webrtc.micOn}
            camOn={webrtc.camOn}
            mediaError={webrtc.mediaError}
            onToggleMic={webrtc.toggleMic}
            onToggleCam={webrtc.toggleCam}
            onStopMedia={webrtc.stopLocalMedia}
          />
        )}

        {tab === 'lobby' && (
          <LobbyView
            games={games}
            room={room}
            friends={friends}
            joinError={joinError}
            onJoinCode={joinByCode}
            onPickGame={pickGame}
            onPlayWithPartner={(gameId, partner) => inviteFriend(partner.id, gameId)}
            onGoToRoom={() => setTab('room')}
          />
        )}

        {tab === 'room' && room && <RoomView api={roomApi} user={user} games={games} friends={friends} onInviteFriend={inviteFriend} />}

        {tab === 'chat' && (
          <TotalChatPanel
            user={user}
            friends={friends}
            selectedDmFriend={selectedDmFriend}
            onSelectDmFriend={setSelectedDmFriend}
            globalMessages={globalMessages}
            dmMessages={dmMessages}
            onSendGlobal={(content) => socket?.emit('chat:global', { content })}
            onSendDM={(recipientId, content) => socket?.emit('chat:dm', { recipientId, content })}
            onInviteFriend={inviteFriend}
          />
        )}

        {tab === 'friends' && (
          <FriendsPanel
            user={user}
            friends={friends}
            incoming={incoming}
            outgoing={outgoing}
            activeRoomCode={room?.code || null}
            onRefresh={refreshFriends}
            onInviteFriend={inviteFriend}
            onOpenDM={(friend) => {
              setSelectedDmFriend(friend);
              setTab('chat');
            }}
          />
        )}

        {tab === 'scores' && <ScoresView games={games} scores={scores} stats={stats} />}
      </main>
    </div>
  );
}
