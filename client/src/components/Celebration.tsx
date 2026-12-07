import { useEffect, useRef, useState } from 'react';
import { Copy, RotateCcw, Trophy, X } from 'lucide-react';
import type { GameInfo, RoomMember, RoomState } from '../types';
import { playWinFanfare } from '../lib/api';

const COLORS = ['#F25F70', '#F5B749', '#4FD1A5', '#60A5FA', '#A78BFA', '#FB923C'];

function Confetti() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const parts = Array.from({ length: 140 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 200,
      y: canvas.height * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      size: 5 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      spin: Math.random() * Math.PI,
    }));
    const start = performance.now();
    let raf = 0;
    const frame = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of parts) {
        p.vy += 0.35;
        p.x += p.vx;
        p.y += p.vy;
        p.spin += 0.2;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (t - start < 2800) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60]" />;
}

interface Props {
  gameState: any;
  userId: number;
  members: RoomMember[];
  gameInfo: GameInfo;
  series: RoomState['series'];
  onRematch: () => void;
}

/** Confetti + a shareable match card when I win a competitive match. */
export function Celebration({ gameState, userId, members, gameInfo, series, onRematch }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const prevWinner = useRef(gameState?.winner);
  const won = gameState?.winner === userId;

  useEffect(() => {
    if (gameState?.winner !== prevWinner.current) {
      prevWinner.current = gameState?.winner;
      if (gameState?.winner) playWinFanfare();
      setOpen(gameState?.winner === userId);
    }
  }, [gameState?.winner, userId]);

  if (!open || !won) return null;
  const opponent = members.find((m) => m.id !== userId);
  const me = members.find((m) => m.id === userId);
  const myWins = series?.wins[userId] || 0;
  const theirWins = opponent ? series?.wins[opponent.id] || 0 : 0;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const summary = `🏆 ${me?.display_name} beat ${opponent?.display_name ?? 'their partner'} at ${gameInfo.name}${
    series ? ` · series ${myWins}–${theirWins}` : ''
  } on DuoPlay ${gameInfo.emoji}`;

  return (
    <>
      {!reducedMotion && <Confetti />}
      <div role="dialog" aria-modal="true" aria-labelledby="win-title" className="fixed inset-0 z-[55] flex items-center justify-center bg-black/50 p-4">
        <div className="relative w-full max-w-sm rounded-3xl p-6 text-center space-y-4 border border-[#F5B749]/50 bg-gradient-to-br from-[#2A2140] to-[#1C2035] shadow-2xl">
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute top-3 right-3 text-[#9CA3BF] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
          <Trophy className="w-12 h-12 mx-auto text-[#F5B749]" aria-hidden />
          <h2 id="win-title" className="font-display text-2xl font-bold">
            You won {gameInfo.emoji}
          </h2>
          <p className="text-sm text-[#9CA3BF]">
            {gameInfo.name} vs {opponent?.display_name ?? 'your partner'}
          </p>
          {series && opponent && (
            <div className="text-3xl font-bold font-display">
              {myWins} <span className="text-[#9CA3BF] text-lg">–</span> {theirWins}
              {series.draws > 0 && <span className="block text-xs text-[#9CA3BF] font-normal">{series.draws} draw(s)</span>}
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onRematch();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#4FD1A5] text-[#131624] text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Rematch
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(summary);
                setCopied(true);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/10 text-sm font-semibold cursor-pointer"
            >
              <Copy className="w-4 h-4" /> {copied ? 'Copied!' : 'Share'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
