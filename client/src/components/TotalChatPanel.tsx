import React, { useEffect, useRef, useState } from 'react';
import { Globe, Heart, Send, Sparkles } from 'lucide-react';
import type { ChatMessage, Friend, User } from '../types';
import { CuteEmojiPicker } from './CuteEmojiPicker';

interface Props {
  user: User;
  friends: Friend[];
  selectedDmFriend: Friend | null;
  onSelectDmFriend: (friend: Friend | null) => void;
  globalMessages: ChatMessage[];
  dmMessages: ChatMessage[];
  onSendGlobal: (content: string) => void;
  onSendDM: (friendId: number, content: string) => void;
  onInviteFriend: (friendId: number) => void;
}

export function TotalChatPanel({
  user,
  friends,
  selectedDmFriend,
  onSelectDmFriend,
  globalMessages,
  dmMessages,
  onSendGlobal,
  onSendDM,
  onInviteFriend,
}: Props) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const messages = selectedDmFriend ? dmMessages : globalMessages;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedDmFriend?.id]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    if (selectedDmFriend) onSendDM(selectedDmFriend.id, clean);
    else onSendGlobal(clean);
    setText('');
  };

  return (
    <div className="grid md:grid-cols-[240px_1fr] gap-4 h-[calc(100vh-140px)] min-h-[480px]">
      {/* Thread List */}
      <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-3 flex flex-col gap-1.5 overflow-y-auto">
        <div className="text-xs font-semibold text-[#9CA3BF] px-2 py-1">Channels</div>
        <button
          type="button"
          onClick={() => onSelectDmFriend(null)}
          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
            !selectedDmFriend ? 'bg-[#F25F70] text-white' : 'text-[#F5F3EE] hover:bg-white/6'
          }`}
        >
          <Globe className="w-4 h-4 shrink-0" />
          <span className="truncate">Total Lounge Chat</span>
        </button>

        <div className="text-xs font-semibold text-[#9CA3BF] px-2 pt-3 pb-1">Direct Messages</div>
        {friends.length === 0 ? (
          <div className="text-xs text-[#9CA3BF]/70 px-2">Add your wife or friends to unlock private DMs.</div>
        ) : (
          friends.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onSelectDmFriend(f)}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                selectedDmFriend?.id === f.id ? 'bg-[#F25F70] text-white' : 'text-[#F5F3EE] hover:bg-white/6'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${f.online ? 'bg-[#4FD1A5]' : 'bg-[#9CA3BF]/40'}`} />
                <span className="truncate">{f.display_name}</span>
              </div>
              {f.is_partner && <Heart className="w-3.5 h-3.5 fill-current shrink-0" />}
            </button>
          ))
        )}
      </div>

      {/* Chat Conversation */}
      <div className="bg-[#1C2035] border border-white/10 rounded-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-sm flex items-center gap-2">
              {selectedDmFriend ? selectedDmFriend.display_name : 'Total Lounge Chat'}
              {selectedDmFriend?.is_partner && <Heart className="w-3.5 h-3.5 fill-[#F25F70] text-[#F25F70]" />}
            </div>
            <div className="text-xs text-[#9CA3BF]">
              {selectedDmFriend ? 'Persistent private messages saved in SQLite' : 'Always-on chat across DuoPlay'}
            </div>
          </div>

          {selectedDmFriend && (
            <button
              type="button"
              onClick={() => onInviteFriend(selectedDmFriend.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5B749]/20 text-[#F5B749] hover:bg-[#F5B749]/30 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Invite to Game
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && (
            <div className="h-full flex items-center justify-center text-sm text-[#9CA3BF]">
              No messages yet. Say hi!
            </div>
          )}
          {messages.map((m) => {
            const mine = m.sender_id === user.id;
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <div className="text-[11px] text-[#9CA3BF] mb-1 px-1">{mine ? 'You' : m.display_name}</div>
                <div
                  className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                    mine
                      ? 'bg-[#F25F70] text-white rounded-br-sm'
                      : 'bg-[#252A44] text-[#F5F3EE] rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSend} className="p-3 border-t border-white/8 flex items-center gap-2">
          <CuteEmojiPicker onSelect={(emoji) => setText((prev) => prev + emoji)} />
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={selectedDmFriend ? `Message ${selectedDmFriend.display_name}...` : 'Message Total Chat...'}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-sm text-[#F5F3EE]"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#F25F70] hover:bg-[#e14f60] text-white font-semibold transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
