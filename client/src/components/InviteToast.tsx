import { Check, X } from 'lucide-react';
import type { InvitePayload } from '../types';

export function InviteToast({ invite, onJoin, onDismiss }: { invite: InvitePayload; onJoin: () => void; onDismiss: () => void }) {
  return (
    <div role="alertdialog" aria-label="Game invite" className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(20rem,calc(100vw-2rem))] bg-[#1C2035] border border-[#F5B749]/50 rounded-2xl p-4 shadow-2xl space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-[#F5B749]">Game Invite {invite.gameEmoji}</div>
          <div className="text-sm font-bold mt-0.5">
            {invite.from.display_name} invited you to {invite.gameName}!
          </div>
          <div className="text-xs text-[#9CA3BF]">Room Code: {invite.roomCode}</div>
        </div>
        <button type="button" onClick={onDismiss} aria-label="Dismiss invite" className="text-[#9CA3BF] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onJoin} className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#4FD1A5] text-[#131624] text-xs font-bold cursor-pointer">
          <Check className="w-4 h-4" /> Join Room
        </button>
        <button type="button" onClick={onDismiss} className="px-4 py-2 rounded-xl bg-white/8 text-xs font-semibold cursor-pointer">
          Decline
        </button>
      </div>
    </div>
  );
}
