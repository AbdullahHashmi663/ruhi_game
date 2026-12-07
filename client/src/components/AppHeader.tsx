import { useState } from 'react';
import { Gamepad2, Heart, LogOut, MessageSquare, Palette, Sparkles, Trophy, Users } from 'lucide-react';
import { APP_THEMES } from '../lib/themes';
import type { User } from '../types';

export type Tab = 'lobby' | 'room' | 'chat' | 'friends' | 'scores';

interface Props {
  user: User;
  tab: Tab;
  roomCode: string | null;
  incomingCount: number;
  themeId: string;
  onTab: (tab: Tab) => void;
  onTheme: (id: string) => void;
  onLogout: () => void;
}

export function AppHeader({ user, tab, roomCode, incomingCount, themeId, onTab, onTheme, onLogout }: Props) {
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  type NavItem = { id: Tab; label: string; icon: typeof Gamepad2 };
  const items: NavItem[] = [
    { id: 'lobby', label: 'Games', icon: Gamepad2 },
    ...(roomCode ? [{ id: 'room', label: 'Live Room', icon: Sparkles } as NavItem] : []),
    { id: 'chat', label: 'Total Chat', icon: MessageSquare },
    { id: 'friends', label: `Friends${incomingCount ? ` (${incomingCount})` : ''}`, icon: Users },
    { id: 'scores', label: 'Scores', icon: Trophy },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#131624]/90 backdrop-blur-md border-b border-white/8">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <button type="button" onClick={() => onTab('lobby')} className="font-display text-xl font-bold flex items-center gap-2 cursor-pointer">
            <Heart className="w-5 h-5 fill-[#F25F70] text-[#F25F70]" aria-hidden />
            <span className="hidden min-[480px]:inline">DuoPlay</span>
            <span className="sr-only min-[480px]:hidden">DuoPlay home</span>
          </button>
          {roomCode && (
            <button
              type="button"
              onClick={() => onTab('room')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#4FD1A5]/15 border border-[#4FD1A5]/35 text-xs font-semibold text-[#4FD1A5] cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[#4FD1A5] animate-pulse" aria-hidden />
              Room {roomCode}
            </button>
          )}
        </div>

        <nav className="flex items-center gap-0.5 sm:gap-1.5 min-w-0" aria-label="Main">
          {items.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => onTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  active ? 'bg-[#F25F70] text-white' : 'text-[#9CA3BF] hover:text-white hover:bg-white/6'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden />
                <span className="hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowThemeMenu((v) => !v)}
              aria-label="Change theme"
              aria-expanded={showThemeMenu}
              className="p-2 rounded-xl bg-white/6 hover:bg-white/12 text-[#F5B749] cursor-pointer"
            >
              <Palette className="w-4 h-4" />
            </button>
            {showThemeMenu && (
              <div className="absolute right-0 top-11 z-50 w-52 bg-[#1C2035] border border-white/15 rounded-2xl p-2 shadow-2xl space-y-1">
                <div className="text-[11px] font-semibold text-[#9CA3BF] px-2 py-1">Custom Themes</div>
                {APP_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onTheme(t.id);
                      setShowThemeMenu(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      themeId === t.id ? 'bg-[#F25F70] text-white' : 'hover:bg-white/8 text-[#F5F3EE]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span>{t.emoji}</span>
                      <span>{t.name}</span>
                    </span>
                    <span className="flex items-center gap-0.5">
                      {t.swatch.map((c, i) => (
                        <span key={i} className="w-2.5 h-2.5 rounded-full border border-white/30" style={{ backgroundColor: c }} />
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ backgroundColor: user.avatar_color }}>
              {user.display_name.slice(0, 2).toUpperCase()}
            </div>
            <span className="text-xs font-semibold">{user.display_name}</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="p-2 rounded-xl bg-white/6 hover:bg-white/12 text-[#9CA3BF] hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
