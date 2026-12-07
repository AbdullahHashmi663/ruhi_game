import React, { useState } from 'react';
import { Heart, Sparkles, Video, Gamepad2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { User } from '../types';

interface Props {
  onAuth: (user: User) => void;
}

export function AuthScreen({ onAuth }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? { username, displayName: displayName || username, password }
          : { username, password };
      const data = await apiFetch<{ user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      onAuth(data.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#131624] flex items-center justify-center p-4 safe-pad">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-8 items-center">
        {/* Left Hero */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1C2035] border border-white/10 text-sm text-[#F5B749]">
            <Heart className="w-4 h-4 fill-[#F25F70] text-[#F25F70]" />
            <span>Made for couples & close friends</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-tight text-[#F5F3EE]">
            DuoPlay
          </h1>
          <p className="text-[#9CA3BF] text-lg leading-relaxed max-w-md">
            Your private game-night lounge. Play 22+ classic & couple games with live camera, voice, in-game chat, and persistent messaging—completely free.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-[#1C2035] border border-white/8">
              <Gamepad2 className="w-5 h-5 text-[#F5B749] mb-2" />
              <div className="font-semibold text-sm">22+ Games</div>
              <div className="text-xs text-[#9CA3BF]">Chess, 3D Boards, Truth or Dare & Quest</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#1C2035] border border-white/8">
              <Video className="w-5 h-5 text-[#F25F70] mb-2" />
              <div className="font-semibold text-sm">Live Cam & Mic</div>
              <div className="text-xs text-[#9CA3BF]">Stays connected while switching games</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#1C2035] border border-white/8">
              <Sparkles className="w-5 h-5 text-[#4FD1A5] mb-2" />
              <div className="font-semibold text-sm">Private Rooms</div>
              <div className="text-xs text-[#9CA3BF]">6-letter code or instant friend invite</div>
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="bg-[#1C2035] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="flex gap-2 p-1 bg-[#131624] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition ${
                mode === 'register' ? 'bg-[#F25F70] text-white' : 'text-[#9CA3BF] hover:text-white'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition ${
                mode === 'login' ? 'bg-[#F25F70] text-white' : 'text-[#9CA3BF] hover:text-white'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#9CA3BF] mb-1.5">Username</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. abdullah"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-[#F5F3EE] placeholder:text-[#9CA3BF]/50"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-[#9CA3BF] mb-1.5">Display Name</label>
                <input
                  type="text"
                  maxLength={28}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How your partner sees you"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-[#F5F3EE] placeholder:text-[#9CA3BF]/50"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#9CA3BF] mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-[#F5F3EE] placeholder:text-[#9CA3BF]/50"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#F25F70]/15 border border-[#F25F70]/40 text-sm text-[#F25F70]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#F25F70] hover:bg-[#e14f60] disabled:opacity-60 text-white font-semibold transition cursor-pointer"
            >
              {loading ? 'Please wait...' : mode === 'register' ? 'Join DuoPlay' : 'Enter Lounge'}
            </button>
          </form>

          <p className="text-xs text-[#9CA3BF] text-center mt-5">
            Tip: Create an account for yourself and one for your wife (even in two browser tabs or on her phone!) to play live.
          </p>
        </div>
      </div>
    </div>
  );
}
