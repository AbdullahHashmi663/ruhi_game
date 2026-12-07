// Sync Tap: a shared metronome counts you in, then you both tap 8 beats. Each client measures its
// taps against its own local beat (so network lag doesn't matter); the server combines the scores.
import { randomInt } from 'node:crypto';

const BEATS = 8;
const WINDOW_MS = 300;
const COUNTDOWN_MS = 3500;

export function init({ gameId, players }) {
  return { gameId, players, phase: 'ready', ready: {}, bpm: 90, startAt: null, results: {}, round: 1, best: 0, lastTeamScore: null };
}

function beatScore(off) {
  return off === null ? 0 : Math.max(0, Math.round(100 - Math.abs(off) / 3));
}

export async function apply(state, userId, action) {
  if (!state.players.includes(userId)) return { error: 'Spectators can’t tap' };
  if (action.type === 'ready') {
    if (state.phase !== 'ready') return { error: 'Round already running' };
    state.ready[userId] = true;
    if (Object.keys(state.ready).length >= state.players.length) {
      state.phase = 'playing';
      state.bpm = 80 + randomInt(9) * 5;
      state.startAt = Date.now() + COUNTDOWN_MS;
    }
    return { state };
  }
  if (action.type === 'submit') {
    if (state.phase !== 'playing' || state.results[userId]) return { error: 'Not accepting taps' };
    const raw = Array.isArray(action.offsets) ? action.offsets.slice(0, BEATS) : [];
    if (raw.length !== BEATS) return { error: 'Invalid taps' };
    const offsets = raw.map((v) => (v === null || !Number.isFinite(Number(v)) || Math.abs(Number(v)) > WINDOW_MS ? null : Math.round(Number(v))));
    state.results[userId] = { offsets, score: offsets.reduce((s, o) => s + beatScore(o), 0) };
    if (Object.keys(state.results).length >= state.players.length) {
      const res = state.players.map((p) => state.results[p]);
      let together = null;
      if (res.length === 2) {
        const pairs = res[0].offsets.map((o, i) => (o === null || res[1].offsets[i] === null ? null : Math.abs(o - res[1].offsets[i]))).filter((x) => x !== null);
        together = pairs.length ? Math.round(pairs.reduce((a, b) => a + b, 0) / pairs.length) : null;
      }
      state.lastTeamScore = res.reduce((s, r) => s + r.score, 0);
      state.togetherMs = together;
      state.best = Math.max(state.best, state.lastTeamScore);
      state.phase = 'results';
    }
    return { state };
  }
  if (action.type === 'next-round') {
    if (state.phase !== 'results') return { error: 'Finish this round first' };
    Object.assign(state, { phase: 'ready', ready: {}, results: {}, startAt: null, round: state.round + 1 });
    return { state };
  }
  return { error: 'Invalid action' };
}

// Clients schedule beats relative to receipt time, so send the remaining countdown, not a timestamp.
export function view(state) {
  return { ...state, startAt: undefined, startsInMs: state.startAt ? state.startAt - Date.now() : null, beats: BEATS, windowMs: WINDOW_MS };
}

export const competitive = false;
