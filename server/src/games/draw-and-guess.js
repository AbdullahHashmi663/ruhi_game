import { sanitizeStroke } from './shared.js';
import { DRAW_WORDS } from '../gameCatalog.js';

export function init({ gameId, players, p0, p1, room }) {
  const word = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];
  return {
    gameId,
    players,
    drawerIndex: 0,
    word,
    strokes: [],
    scores: Object.fromEntries(players.map((id) => [id, 0])),
    round: 1,
    guessedBy: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  const drawerId = state.players[state.drawerIndex];
  if (action.type === 'stroke') {
    if (userId !== drawerId) return { error: 'Only drawer can draw' };
    const stroke = sanitizeStroke(action.stroke);
    if (!stroke) return { error: 'Invalid stroke' };
    if (state.strokes.length < 400) state.strokes.push(stroke);
    return { state };
  }
  if (action.type === 'clear') {
    if (userId !== drawerId) return { error: 'Only drawer can clear' };
    state.strokes = [];
    return { state };
  }
  if (action.type === 'guess') {
    if (userId === drawerId && state.players.length > 1) return { error: 'Drawer cannot guess' };
    if (state.guessedBy) return { error: 'Already guessed. Start the next round!' };
    const g = String(action.guess || '').trim().slice(0, 40).toLowerCase();
    if (g === state.word.toLowerCase()) {
      state.guessedBy = userId;
      state.scores[userId] = (state.scores[userId] || 0) + 10;
      state.scores[drawerId] = (state.scores[drawerId] || 0) + 5;
      return { state };
    }
    return { state, wrongGuess: g };
  }
  if (action.type === 'next-round') {
    state.drawerIndex = (state.drawerIndex + 1) % Math.max(1, state.players.length);
    state.word = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];
    state.strokes = [];
    state.guessedBy = null;
    state.round += 1;
    return { state };
  }
  return { error: 'Invalid draw action' };
}

export const competitive = false;

export function view(state, userId) {
  const isDrawer = state.players[state.drawerIndex] === userId;
  return {
    ...state,
    word: isDrawer || state.guessedBy ? state.word : null,
    wordHint: state.word ? state.word.replace(/[a-z]/gi, '_') : '',
    wordLength: state.word ? state.word.length : 0,
  };
}

export function onPlayerAdded(state, uid) {
  if (state.scores[uid] === undefined) state.scores[uid] = 0;
}
