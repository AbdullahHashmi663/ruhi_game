import React, { useState } from 'react';
import { Smile } from 'lucide-react';

const EMOJI_GROUPS = [
  {
    label: 'Cute ❤️',
    emojis: ['🥰', '😘', '🥺', '💖', '💕', '🫶', '😍', '🙈', '🧸', '🌸', '🍓', '💌', '🦋', '✨', '🌹', '🤍'],
  },
  {
    label: 'Fun 😂',
    emojis: ['😂', '🤣', '😭', '😜', '🤭', '🥳', '😎', '🤩', '😱', '🤯', '👏', '🔥', '👑', '🎉', '☕', '🍕'],
  },
  {
    label: 'Games 🏸',
    emojis: ['🏸', '⚽', '🏏', '♟️', '🎲', '🏆', '🎯', '🎮', '💪', '🙌', '🤝', '⚡', '💥', '🥇', '🎀', '💫'],
  },
];

interface Props {
  onSelect: (emoji: string) => void;
  align?: 'left' | 'right';
}

export function CuteEmojiPicker({ onSelect, align = 'left' }: Props) {
  const [open, setOpen] = useState(false);
  const [groupIdx, setGroupIdx] = useState(0);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Insert cute emoji"
        className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-[#F5B749] transition cursor-pointer"
      >
        <Smile className="w-4 h-4" />
      </button>

      {open && (
        <div
          className={`absolute bottom-11 ${
            align === 'right' ? 'right-0' : 'left-0'
          } z-50 w-64 bg-[#1C2035] border border-white/15 rounded-2xl p-2.5 shadow-2xl space-y-2`}
        >
          <div className="flex gap-1">
            {EMOJI_GROUPS.map((g, idx) => (
              <button
                key={g.label}
                type="button"
                onClick={() => setGroupIdx(idx)}
                className={`flex-1 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  groupIdx === idx ? 'bg-[#F25F70] text-white' : 'bg-[#131624] text-[#9CA3BF]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-8 gap-1">
            {EMOJI_GROUPS[groupIdx].emojis.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onSelect(emoji);
                  setOpen(false);
                }}
                className="h-7 rounded-lg hover:bg-white/15 text-base flex items-center justify-center transition hover:scale-115 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
