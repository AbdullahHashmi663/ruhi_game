import { useEffect, useState } from 'react';
import { Copy, MessageCircle, Plus, Send, Shuffle, Timer, X } from 'lucide-react';
import type { ChatMessage, Friend, GameInfo, User } from '../types';
import type { RoomApi } from '../hooks/useRoom';
import { useTurnAlerts } from '../hooks/useTurnAlerts';
import { CuteEmojiPicker } from './CuteEmojiPicker';
import { GameRenderer } from './games/GameRenderer';
import { Celebration } from './Celebration';

const QUICK_REACTIONS = ['🥰', '😘', '💖', '🫶', '😂', '🔥'];
const TIMER_OPTIONS = [
  { seconds: 0, label: 'No timer' },
  { seconds: 30, label: 'Blitz · 30s' },
  { seconds: 60, label: 'Standard · 60s' },
  { seconds: 120, label: 'Relaxed · 2m' },
];

function useIsDesktop() {
  const query = '(min-width: 1024px)';
  const [desktop, setDesktop] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return desktop;
}

interface Props {
  api: RoomApi;
  user: User;
  games: GameInfo[];
  friends: Friend[];
  onInviteFriend: (friendId: number) => void;
}

export function RoomView({ api, user, games, friends, onInviteFriend }: Props) {
  const room = api.room!;
  const gameInfo = games.find((g) => g.id === room.activeGameId) || games[0];
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const isMyTurn = useTurnAlerts(api.gameState, user.id);
  const { setChatOpen } = api;

  const chatVisible = isDesktop || drawerOpen;
  useEffect(() => {
    setChatOpen(chatVisible);
    return () => setChatOpen(false);
  }, [chatVisible, setChatOpen]);

  if (!gameInfo) return null;
  const invitable = friends.filter((f) => f.online && !room.members.some((m) => m.id === f.id));

  const chat = (
    <RoomChat
      user={user}
      messages={room.chat}
      onSend={api.sendChat}
      onReact={api.sendReaction}
      onClose={isDesktop ? undefined : () => setDrawerOpen(false)}
    />
  );

  return (
    <div className="space-y-4 relative pb-16 lg:pb-0">
      {/* Floating emoji reactions */}
      <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-40 flex gap-2" aria-hidden>
        {api.reactions.map((r) => (
          <div key={r.id} className="px-3 py-1.5 rounded-full bg-[#1C2035]/95 border border-white/15 shadow-lg text-lg animate-bounce">
            {r.emoji} <span className="text-xs text-[#9CA3BF]">{r.from}</span>
          </div>
        ))}
      </div>

      {/* Room control bar */}
      <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs text-[#9CA3BF]">Private Room:</span>
          <span className="font-mono font-bold text-base tracking-widest text-[#F5B749]">{room.code}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(`${window.location.origin}/?room=${room.code}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> {copied ? 'Link Copied!' : 'Copy Invite Link'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#9CA3BF]" title={room.matchInProgress ? 'Change the timer between matches' : 'Optional turn timer for turn-based games'}>
            <Timer className="w-3.5 h-3.5" aria-hidden />
            <span className="sr-only">Turn timer</span>
            <select
              value={room.turnTimerSec}
              disabled={room.matchInProgress}
              onChange={(e) => api.setTimer(Number(e.target.value))}
              className="bg-[#131624] border border-white/10 rounded-lg px-2 py-1 text-xs text-[#F5F3EE] disabled:opacity-50"
            >
              {TIMER_OPTIONS.map((o) => (
                <option key={o.seconds} value={o.seconds}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setShowSwitcher((v) => !v)}
            aria-expanded={showSwitcher}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Switch Game ({games.length})
          </button>
          <button
            type="button"
            onClick={api.spin}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5B749]/20 text-[#F5B749] hover:bg-[#F5B749]/30 text-xs font-semibold cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" /> Spin Random
          </button>
          <button
            type="button"
            onClick={() => api.leaveRoom()}
            className="px-3 py-1.5 rounded-xl bg-[#F25F70]/20 text-[#F25F70] hover:bg-[#F25F70]/30 text-xs font-semibold cursor-pointer"
          >
            Leave Room
          </button>
        </div>
      </div>

      {showSwitcher && (
        <div className="bg-[#1C2035] border border-[#F5B749]/30 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {games.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                if (api.switchGame(g.id)) setShowSwitcher(false);
              }}
              className={`p-2 rounded-xl text-xs font-semibold text-left transition cursor-pointer ${
                room.activeGameId === g.id ? 'bg-[#F25F70] text-white' : 'bg-[#131624] hover:bg-white/10 text-[#F5F3EE]'
              }`}
            >
              {g.emoji} {g.name}
            </button>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_320px] gap-4 items-start">
        <GameRenderer
          gameInfo={gameInfo}
          gameState={api.gameState}
          room={room}
          userId={user.id}
          isMyTurn={isMyTurn}
          errorMsg={api.gameError}
          onAction={api.sendAction}
          onReset={api.rematch}
          onUndoRequest={api.requestUndo}
          onUndoRespond={api.respondUndo}
        />

        <div className="space-y-4">
          {invitable.length > 0 && (
            <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#9CA3BF]">Invite into this room</div>
              {invitable.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium truncate">
                    {f.is_partner ? '❤️ ' : ''}
                    {f.display_name}
                  </span>
                  <button type="button" onClick={() => onInviteFriend(f.id)} className="px-2.5 py-1 rounded-lg bg-[#F25F70] text-white font-semibold cursor-pointer">
                    Invite
                  </button>
                </div>
              ))}
            </div>
          )}
          {isDesktop && chat}
        </div>
      </div>

      {/* Mobile: chat lives in a bottom drawer so the board gets the full screen */}
      {!isDesktop && (
        <>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open chat${api.unreadChat ? `, ${api.unreadChat} unread` : ''}`}
            className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-[#F25F70] text-white text-sm font-bold shadow-xl cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" /> Chat
            {api.unreadChat > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-white text-[#F25F70] text-[11px] flex items-center justify-center">{api.unreadChat}</span>}
          </button>
          {drawerOpen && (
            <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40" onClick={() => setDrawerOpen(false)}>
              <div className="max-h-[75vh] safe-pad" onClick={(e) => e.stopPropagation()}>
                {chat}
              </div>
            </div>
          )}
        </>
      )}

      <Celebration gameState={api.gameState} userId={user.id} members={room.members} gameInfo={gameInfo} series={room.series} onRematch={api.rematch} />
    </div>
  );
}

function RoomChat({
  user,
  messages,
  onSend,
  onReact,
  onClose,
}: {
  user: User;
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onReact: (emoji: string) => void;
  onClose?: () => void;
}) {
  const [input, setInput] = useState('');
  return (
    <div className="bg-[#1C2035] border border-white/10 rounded-2xl flex flex-col h-[420px] max-h-[75vh] overflow-hidden" role="region" aria-label="In-game chat">
      <div className="px-3.5 py-2.5 border-b border-white/8 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold">In-Game Chat</span>
        <div className="flex items-center gap-1">
          {QUICK_REACTIONS.map((emoji) => (
            <button key={emoji} type="button" aria-label={`Send ${emoji} reaction`} onClick={() => onReact(emoji)} className="hover:scale-125 transition text-sm cursor-pointer p-0.5">
              {emoji}
            </button>
          ))}
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Close chat" className="ml-1 text-[#9CA3BF] hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2" aria-live="polite">
        {messages.length === 0 && <div className="text-xs text-[#9CA3BF] text-center py-8">Chat live while playing! Reactions float right onto the board.</div>}
        {messages.map((m) => {
          const mine = m.sender_id === user.id;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              <span className="text-[10px] text-[#9CA3BF] px-1">{mine ? 'You' : m.display_name}</span>
              <div className={`px-3 py-1.5 rounded-xl text-xs max-w-[85%] break-words ${mine ? 'bg-[#F25F70] text-white' : 'bg-[#252A44] text-[#F5F3EE]'}`}>{m.content}</div>
            </div>
          );
        })}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          onSend(input.trim());
          setInput('');
        }}
        className="p-2.5 border-t border-white/8 flex items-center gap-1.5"
      >
        <CuteEmojiPicker onSelect={(emoji) => setInput((prev) => prev + emoji)} />
        <label htmlFor="room-chat-input" className="sr-only">
          Message
        </label>
        <input
          id="room-chat-input"
          type="text"
          value={input}
          maxLength={400}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Say something cute..."
          className="flex-1 px-3 py-2 rounded-xl bg-[#131624] border border-white/10 text-xs"
        />
        <button type="submit" aria-label="Send message" className="p-2 rounded-xl bg-[#F25F70] text-white cursor-pointer">
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
