// Hot or Cold Map: one of you hides a treasure on a 10x10 island map, the other searches with
// automatic hot/cold hints. Swap roles; fewer total guesses wins.
import { randomInt } from 'node:crypto';

const N = 10;
const MAX_GUESSES = 25;

function heat(dist) {
  if (dist === 0) return 'found';
  if (dist <= 1.5) return 'burning';
  if (dist <= 3) return 'hot';
  if (dist <= 5) return 'warm';
  if (dist <= 7) return 'cool';
  return 'cold';
}

export function init({ gameId, players }) {
  return {
    gameId,
    players,
    mapSeed: randomInt(1, 1_000_000),
    round: 0, // round 0: players[0] hides; round 1: players[1] hides
    phase: 'hide',
    treasure: null,
    guesses: [],
    results: {}, // seekerId -> guesses used
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  const solo = state.players.length < 2;
  const hider = state.players[state.round % state.players.length];
  const seeker = solo ? hider : state.players[(state.round + 1) % 2];
  const r = Number(action.r);
  const c = Number(action.c);
  const validCell = Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < N && c >= 0 && c < N;

  if (action.type === 'hide') {
    if (state.phase !== 'hide' || userId !== hider) return { error: 'It’s not your turn to hide' };
    if (!validCell) return { error: 'Pick a spot on the map' };
    state.treasure = { r, c };
    state.phase = 'seek';
    return { state };
  }
  if (action.type === 'seek') {
    if (state.phase !== 'seek' || userId !== seeker) return { error: 'It’s not your turn to search' };
    if (!validCell) return { error: 'Pick a spot on the map' };
    if (state.guesses.some((g) => g.r === r && g.c === c)) return { error: 'Already searched there' };
    const dist = Math.hypot(r - state.treasure.r, c - state.treasure.c);
    const prev = state.guesses[state.guesses.length - 1];
    const trend = prev ? (dist < prev.dist ? 'warmer' : dist > prev.dist ? 'colder' : 'same') : null;
    state.guesses.push({ r, c, dist, heat: heat(dist), trend });
    const found = dist === 0;
    if (!found && state.guesses.length < MAX_GUESSES) return { state };

    state.results[seeker] = found ? state.guesses.length : MAX_GUESSES + 1;
    if (solo || state.round === 1) {
      state.phase = 'done';
      if (solo) return { state };
      const [a, b] = state.players;
      if (state.results[a] === state.results[b]) {
        state.isDraw = true;
        return { state, matchEnded: true, winnerId: null, isDraw: true };
      }
      state.winner = state.results[a] < state.results[b] ? a : b;
      return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
    }
    state.phase = 'round-over';
    return { state };
  }
  if (action.type === 'next-round') {
    if (state.phase !== 'round-over') return { error: 'Round still going' };
    Object.assign(state, { round: 1, phase: 'hide', treasure: null, guesses: [], mapSeed: randomInt(1, 1_000_000) });
    return { state };
  }
  return { error: 'Invalid action' };
}

export function view(state, userId) {
  const hider = state.players[state.round % state.players.length];
  const showTreasure = userId === hider || state.phase === 'round-over' || state.phase === 'done';
  return { ...state, treasure: showTreasure ? state.treasure : null, guesses: state.guesses.map(({ dist, ...g }) => g) };
}

export const competitive = true;
