import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { card, nameOf, primaryBtn, secondaryBtn } from './shared';

const COUNT_IN = 4;
const AUDIBLE_BEATS = 2; // the metronome drops out after this: keep the rhythm together!

export default function SyncTap({ gameState, userId, members, onAction }: ExtraGameProps) {
  const [phaseLabel, setPhaseLabel] = useState('');
  const [flash, setFlash] = useState(false);
  const taps = useRef<number[]>([]);
  const audioRef = useRef<AudioContext | null>(null);
  const timers = useRef<number[]>([]);
  const roundRef = useRef<number | null>(null);
  const beats: number = gameState.beats || 8;
  const windowMs: number = gameState.windowMs || 300;
  const submitted = Boolean(gameState.results?.[userId]);

  const click = (at: number, accent: boolean) => {
    const ctx = audioRef.current;
    if (!ctx) return;
    const when = ctx.currentTime + Math.max(0, (at - performance.now()) / 1000);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = accent ? 1200 : 800;
    gain.gain.setValueAtTime(0.12, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.07);
  };

  // Schedule this round locally from the remaining countdown the server sent.
  useEffect(() => {
    if (gameState.phase !== 'playing' || gameState.startsInMs === null || roundRef.current === gameState.round || submitted) return;
    roundRef.current = gameState.round;
    audioRef.current ||= new AudioContext();
    taps.current = [];
    const interval = 60000 / gameState.bpm;
    const start = performance.now() + gameState.startsInMs;
    const beatTimes = Array.from({ length: beats }, (_, i) => start + i * interval);
    const later = (fn: () => void, at: number) => timers.current.push(window.setTimeout(fn, Math.max(0, at - performance.now())));

    for (let i = COUNT_IN; i >= 1; i--) {
      const at = start - i * interval;
      click(at, false);
      later(() => setPhaseLabel(String(i)), at);
    }
    beatTimes.forEach((t, i) => {
      if (i < AUDIBLE_BEATS) click(t, true);
      later(() => {
        setPhaseLabel(i < AUDIBLE_BEATS ? 'Tap!' : 'Keep going…');
        setFlash(true);
        window.setTimeout(() => setFlash(false), 90);
      }, t);
    });
    later(() => {
      const used = new Set<number>();
      const offsets = beatTimes.map((bt) => {
        let best: number | null = null;
        taps.current.forEach((tap, idx) => {
          if (used.has(idx)) return;
          const off = tap - bt;
          if (Math.abs(off) <= windowMs && (best === null || Math.abs(off) < Math.abs(taps.current[best] - bt))) best = idx;
        });
        if (best === null) return null;
        used.add(best);
        return Math.round(taps.current[best] - bt);
      });
      setPhaseLabel('');
      onAction({ type: 'submit', offsets });
    }, beatTimes[beats - 1] + windowMs + 50);
  }, [gameState.phase, gameState.round, gameState.startsInMs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      audioRef.current?.close();
    },
    []
  );

  const tap = useCallback(() => {
    taps.current.push(performance.now());
  }, []);

  useEffect(() => {
    if (gameState.phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState.phase, tap]);

  return (
    <div className="max-w-md mx-auto space-y-4 text-center">
      <div className="text-xs text-[#9CA3BF]">
        Round {gameState.round} · best team score {gameState.best}/{beats * 100 * Math.max(1, gameState.players.length)}
      </div>

      {gameState.phase === 'ready' && (
        <div className={card}>
          <p className="text-sm mb-3">
            You’ll hear a 4-click count-in, then {AUDIBLE_BEATS} beats with clicks. The clicks stop and you keep tapping all {beats} beats <em>together</em>. Listen to each other on the call!
          </p>
          <button
            type="button"
            className={primaryBtn}
            disabled={gameState.ready?.[userId]}
            onClick={() => {
              audioRef.current ||= new AudioContext(); // unlock audio on a user gesture
              onAction({ type: 'ready' });
            }}
          >
            {gameState.ready?.[userId] ? 'Waiting for partner…' : "I'm ready"}
          </button>
        </div>
      )}

      {gameState.phase === 'playing' && (
        <>
          <div className="h-8 text-xl font-display font-bold" aria-live="assertive">
            {submitted ? 'Waiting for partner…' : phaseLabel || `${gameState.bpm} BPM`}
          </div>
          <button
            type="button"
            onPointerDown={tap}
            disabled={submitted}
            aria-label="Tap to the beat (or press Space)"
            className={`w-44 h-44 rounded-full text-4xl font-bold mx-auto flex items-center justify-center select-none touch-none transition ${
              flash ? 'bg-[#F5B749] scale-95' : 'bg-[#F25F70]'
            } text-white shadow-2xl cursor-pointer`}
          >
            🥁
          </button>
          <p className="text-[11px] text-[#9CA3BF]">Tap the drum or press Space</p>
        </>
      )}

      {gameState.phase === 'results' && (
        <div className={`${card} space-y-3`}>
          <div className="text-4xl font-display font-bold">{gameState.lastTeamScore}</div>
          <div className="text-xs text-[#9CA3BF]">
            team score{gameState.togetherMs !== null && gameState.togetherMs !== undefined ? ` · you were ${gameState.togetherMs}ms apart on average` : ''}
          </div>
          {gameState.players.map((p: number) => (
            <div key={p} className="text-left">
              <div className="text-xs font-semibold mb-1">
                {nameOf(members, p, userId)}: {gameState.results[p].score}
              </div>
              <div className="flex gap-1" aria-label="Beat accuracy">
                {gameState.results[p].offsets.map((o: number | null, i: number) => (
                  <div
                    key={i}
                    title={o === null ? 'missed' : `${o > 0 ? '+' : ''}${o}ms`}
                    className={`flex-1 h-6 rounded text-[9px] flex items-center justify-center ${
                      o === null ? 'bg-white/10' : Math.abs(o) < 60 ? 'bg-[#4FD1A5]' : Math.abs(o) < 150 ? 'bg-[#F5B749]' : 'bg-[#F25F70]'
                    }`}
                  >
                    {o === null ? '✕' : Math.abs(o) < 60 ? '★' : o > 0 ? 'late' : 'early'}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className={secondaryBtn} onClick={() => onAction({ type: 'next-round' })}>
            Play again
          </button>
        </div>
      )}
    </div>
  );
}
