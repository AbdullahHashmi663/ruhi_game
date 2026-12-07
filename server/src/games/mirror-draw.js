// Mirror Draw: each of you draws one half of a symmetric picture without seeing the other half.
// Reveal together, rate the result, swap sides.
import { randomInt } from 'node:crypto';
import { sanitizeStroke } from './shared.js';

const PROMPTS = ['butterfly', 'face', 'heart', 'house', 'robot', 'owl', 'tree', 'rocket', 'crown', 'cat face', 'flower', 'castle'];
const MAX_STROKES = 200;

export function init({ gameId, players }) {
  return {
    gameId,
    players,
    prompt: PROMPTS[randomInt(PROMPTS.length)],
    leftPlayer: players[0] ?? null,
    strokes: Object.fromEntries(players.map((p) => [p, []])),
    done: {},
    ratings: {},
    revealed: false,
    round: 1,
    ratingHistory: [],
  };
}

export async function apply(state, userId, action) {
  if (!state.players.includes(userId)) return { error: 'Spectators can’t draw' };
  state.strokes[userId] ||= [];
  if (action.type === 'stroke') {
    if (state.revealed || state.done[userId]) return { error: 'Your half is locked in' };
    const stroke = sanitizeStroke(action.stroke);
    if (!stroke) return { error: 'Invalid stroke' };
    if (state.strokes[userId].length >= MAX_STROKES) return { error: 'That’s a lot of strokes! Press Done.' };
    state.strokes[userId].push(stroke);
    return { state };
  }
  if (action.type === 'clear') {
    if (state.revealed || state.done[userId]) return { error: 'Your half is locked in' };
    state.strokes[userId] = [];
    return { state };
  }
  if (action.type === 'done') {
    state.done[userId] = true;
    if (Object.keys(state.done).length >= state.players.length) state.revealed = true;
    return { state };
  }
  if (action.type === 'rate') {
    if (!state.revealed) return { error: 'Reveal first' };
    const stars = Number(action.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { error: 'Rate 1 to 5 stars' };
    state.ratings[userId] = stars;
    if (Object.keys(state.ratings).length >= state.players.length) {
      const vals = Object.values(state.ratings);
      state.ratingHistory.push(Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10);
    }
    return { state };
  }
  if (action.type === 'next-round') {
    if (!state.revealed) return { error: 'Finish this picture first' };
    const left = state.players.find((p) => p !== state.leftPlayer) ?? state.leftPlayer;
    Object.assign(state, {
      prompt: PROMPTS[randomInt(PROMPTS.length)],
      leftPlayer: left,
      strokes: Object.fromEntries(state.players.map((p) => [p, []])),
      done: {},
      ratings: {},
      revealed: false,
      round: state.round + 1,
    });
    return { state };
  }
  return { error: 'Invalid action' };
}

export function view(state, userId) {
  if (state.revealed) return state;
  return {
    ...state,
    strokes: Object.fromEntries(Object.entries(state.strokes).map(([uid, s]) => [uid, Number(uid) === userId ? s : []])),
  };
}

export const competitive = false;
