import { useMemo, useState } from 'react';
import { Clock, DoorOpen, Heart, Play, Zap } from 'lucide-react';
import type { Friend, GameInfo, RoomState } from '../types';

type Filter = 'all' | 'quick' | GameInfo['category'];

const CATEGORY_LABELS: Record<GameInfo['category'], string> = {
  board: 'Board & Strategy',
  couples: 'Couples & Party',
  creative: 'Creative, Word & Card',
  sports: 'Sports & Arcade',
};

interface Props {
  games: GameInfo[];
  room: RoomState | null;
  friends: Friend[];
  joinError: string | null;
  onJoinCode: (code: string) => void;
  onPickGame: (gameId: string) => void;
  onPlayWithPartner: (gameId: string, partner: Friend) => void;
  onGoToRoom: () => void;
}

export function LobbyView({ games, room, friends, joinError, onJoinCode, onPickGame, onPlayWithPartner, onGoToRoom }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [joinCode, setJoinCode] = useState('');

  const partner = friends.find((f) => f.is_partner && f.online) || friends.find((f) => f.is_partner);
  const lastGame = games.find((g) => g.id === localStorage.getItem('duoplay:lastGame'));

  const filters = useMemo(() => {
    const count = (fn: (g: GameInfo) => boolean) => games.filter(fn).length;
    return [
      { id: 'all' as Filter, label: `All Games (${games.length})` },
      { id: 'quick' as Filter, label: `⚡ Quick, 5 min or less (${count((g) => g.minutes <= 5)})` },
      ...(Object.keys(CATEGORY_LABELS) as GameInfo['category'][]).map((c) => ({
        id: c as Filter,
        label: `${CATEGORY_LABELS[c]} (${count((g) => g.category === c)})`,
      })),
    ];
  }, [games]);

  const visible = games.filter((g) => (filter === 'all' ? true : filter === 'quick' ? g.minutes <= 5 : g.category === filter));

  return (
    <div className="space-y-6">
      <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Pick a Game for Tonight</h1>
          <p className="text-sm text-[#9CA3BF] mt-1">
            Start a private room with 1 click, invite your partner, and switch between all {games.length} games without dropping your video call.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (joinCode.trim()) onJoinCode(joinCode.trim());
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="join-code" className="sr-only">
            Room code
          </label>
          <input
            id="join-code"
            type="text"
            maxLength={6}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Room Code"
            autoComplete="off"
            className="w-32 px-3 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-sm font-mono uppercase tracking-widest"
          />
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5B749] text-[#131624] text-sm font-bold cursor-pointer">
            <DoorOpen className="w-4 h-4" /> Join
          </button>
        </form>
        {joinError && (
          <div role="alert" className="w-full text-xs text-[#F25F70]">
            {joinError}
          </div>
        )}
      </div>

      {/* Quick starts */}
      {(room || (lastGame && partner)) && (
        <div className="grid sm:grid-cols-2 gap-3">
          {room && (
            <button
              type="button"
              onClick={onGoToRoom}
              className="flex items-center gap-3 p-4 rounded-2xl bg-[#4FD1A5]/12 border border-[#4FD1A5]/35 text-left cursor-pointer hover:bg-[#4FD1A5]/20 transition"
            >
              <Play className="w-5 h-5 text-[#4FD1A5]" aria-hidden />
              <span>
                <span className="block text-sm font-bold">Continue your game</span>
                <span className="block text-xs text-[#9CA3BF]">
                  Room {room.code} · {games.find((g) => g.id === room.activeGameId)?.name}
                </span>
              </span>
            </button>
          )}
          {!room && lastGame && partner && (
            <button
              type="button"
              onClick={() => onPlayWithPartner(lastGame.id, partner)}
              className="flex items-center gap-3 p-4 rounded-2xl bg-[#F25F70]/12 border border-[#F25F70]/35 text-left cursor-pointer hover:bg-[#F25F70]/20 transition"
            >
              <Heart className="w-5 h-5 text-[#F25F70] fill-[#F25F70]" aria-hidden />
              <span>
                <span className="block text-sm font-bold">
                  Play {lastGame.emoji} {lastGame.name} again with {partner.display_name}
                </span>
                <span className="block text-xs text-[#9CA3BF]">{partner.online ? 'Online now. We’ll send the invite.' : 'Offline right now. Copy the invite link from the room bar to send it.'}</span>
              </span>
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Game categories">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              filter === f.id ? 'bg-[#F25F70] text-white' : 'bg-[#1C2035] text-[#9CA3BF] hover:text-white border border-white/8'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visible.map((g) => (
          <div key={g.id} className="bg-[#1C2035] border border-white/8 hover:border-white/20 rounded-2xl p-4 flex flex-col justify-between gap-4 transition">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl" aria-hidden>
                  {g.emoji}
                </span>
                <div className="flex items-center gap-1.5">
                  {g.has3D && <span className="px-2 py-0.5 rounded-md bg-[#F5B749]/20 text-[#F5B749] text-[10px] font-bold">3D</span>}
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-[#9CA3BF]">
                    {g.minutes <= 5 ? <Zap className="w-3 h-3" aria-hidden /> : <Clock className="w-3 h-3" aria-hidden />}~{g.minutes}m
                  </span>
                  <span className="text-[11px] text-[#9CA3BF]">· {g.players}</span>
                </div>
              </div>
              <h3 className="font-display text-lg font-bold">{g.name}</h3>
              <p className="text-xs text-[#9CA3BF] leading-relaxed">{g.tagline}</p>
            </div>
            <button
              type="button"
              onClick={() => onPickGame(g.id)}
              className="w-full py-2.5 rounded-xl bg-white/8 hover:bg-[#F25F70] text-sm font-semibold transition cursor-pointer"
            >
              {room ? (room.activeGameId === g.id ? 'Back to Game' : 'Switch to Game') : 'Create Private Room'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
