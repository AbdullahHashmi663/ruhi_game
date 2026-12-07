import React, { useState } from 'react';
import { UserPlus, Heart, Check, X, Send, MessageCircle, Copy } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Friend, User } from '../types';

interface Props {
  user: User;
  friends: Friend[];
  incoming: Friend[];
  outgoing: Friend[];
  activeRoomCode: string | null;
  onRefresh: () => void;
  onInviteFriend: (friendId: number) => void;
  onOpenDM: (friend: Friend) => void;
}

export function FriendsPanel({
  user,
  friends,
  incoming,
  outgoing,
  activeRoomCode,
  onRefresh,
  onInviteFriend,
  onOpenDM,
}: Props) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    try {
      const res = await apiFetch('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      setQuery('');
      setStatus(res.status === 'accepted' ? 'Friend request accepted!' : 'Friend request sent!');
      onRefresh();
    } catch (err: any) {
      setStatus(err.message);
    }
  };

  const respond = async (friendshipId: number, accept: boolean) => {
    await apiFetch('/api/friends/respond', {
      method: 'POST',
      body: JSON.stringify({ friendshipId, accept }),
    });
    onRefresh();
  };

  const togglePartner = async (friendshipId: number) => {
    await apiFetch('/api/friends/partner', {
      method: 'POST',
      body: JSON.stringify({ friendshipId }),
    });
    onRefresh();
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(user.friend_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Your Friend Code */}
      <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#9CA3BF] mb-1">Your Friend Code</div>
          <div className="font-mono text-2xl font-bold tracking-widest text-[#F5B749]">{user.friend_code}</div>
          <div className="text-xs text-[#9CA3BF] mt-1">Share this code or your username (@{user.username}) with your wife or friends.</div>
        </div>
        <button
          type="button"
          onClick={copyCode}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-sm font-semibold transition cursor-pointer"
        >
          <Copy className="w-4 h-4" />
          {copied ? 'Copied!' : 'Copy Code'}
        </button>
      </div>

      {/* Add Friend Form */}
      <form onSubmit={sendRequest} className="bg-[#1C2035] border border-white/10 rounded-2xl p-5 space-y-3">
        <div className="font-semibold text-base flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#F25F70]" />
          Add a Friend or Partner
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter username or 6-letter friend code..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-sm text-[#F5F3EE]"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#F25F70] hover:bg-[#e14f60] text-white text-sm font-semibold transition cursor-pointer"
          >
            Add
          </button>
        </div>
        {status && <div className="text-xs text-[#F5B749]">{status}</div>}
      </form>

      {/* Incoming Requests */}
      {incoming.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[#9CA3BF]">Incoming Requests ({incoming.length})</h3>
          {incoming.map((req) => (
            <div
              key={req.friendshipId}
              className="bg-[#1C2035] border border-[#F5B749]/30 rounded-xl p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-xs"
                  style={{ backgroundColor: req.avatar_color }}
                >
                  {req.display_name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="font-semibold text-sm">{req.display_name}</div>
                  <div className="text-xs text-[#9CA3BF]">@{req.username}</div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => respond(req.friendshipId, true)}
                  className="p-2 rounded-lg bg-[#4FD1A5]/20 text-[#4FD1A5] hover:bg-[#4FD1A5]/30 cursor-pointer"
                  title="Accept"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => respond(req.friendshipId, false)}
                  className="p-2 rounded-lg bg-[#F25F70]/20 text-[#F25F70] hover:bg-[#F25F70]/30 cursor-pointer"
                  title="Decline"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Friends List */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold text-[#9CA3BF]">Your Circle ({friends.length})</h3>
        {friends.length === 0 ? (
          <div className="bg-[#1C2035] border border-white/8 rounded-2xl p-8 text-center text-sm text-[#9CA3BF]">
            No friends added yet. Share your friend code with your wife to start playing together!
          </div>
        ) : (
          friends.map((f) => (
            <div
              key={f.id}
              className={`bg-[#1C2035] border rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                f.is_partner ? 'border-[#F25F70]/45' : 'border-white/8'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-xs"
                    style={{ backgroundColor: f.avatar_color }}
                  >
                    {f.display_name.slice(0, 2).toUpperCase()}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#1C2035] ${
                      f.online ? 'bg-[#4FD1A5]' : 'bg-[#9CA3BF]/40'
                    }`}
                  />
                </div>
                <div>
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <span>{f.display_name}</span>
                    {f.is_partner && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#F25F70]/20 text-[#F25F70]">
                        <Heart className="w-3 h-3 fill-[#F25F70]" /> Partner
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#9CA3BF]">
                    @{f.username} • {f.online ? 'Online now' : 'Offline'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => togglePartner(f.friendshipId)}
                  title={f.is_partner ? 'Unpin Partner' : 'Pin as Partner'}
                  className={`p-2 rounded-lg transition cursor-pointer ${
                    f.is_partner
                      ? 'bg-[#F25F70]/20 text-[#F25F70]'
                      : 'bg-white/5 text-[#9CA3BF] hover:text-[#F25F70]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${f.is_partner ? 'fill-[#F25F70]' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDM(f)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Chat
                </button>
                <button
                  type="button"
                  onClick={() => onInviteFriend(f.id)}
                  disabled={!f.online}
                  title={activeRoomCode ? `Invite to room ${activeRoomCode}` : 'Creates a private room & invites'}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F25F70] hover:bg-[#e14f60] disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Invite
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {outgoing.length > 0 && (
        <div className="text-xs text-[#9CA3BF]">
          Pending sent requests: {outgoing.map((o) => `@${o.username}`).join(', ')}
        </div>
      )}
    </div>
  );
}
