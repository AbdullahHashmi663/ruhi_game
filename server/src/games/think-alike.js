import { shuffle, hideOthers } from './shared.js';
import { THINK_ALIKE_PROMPTS } from '../gameCatalog.js';

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    promptIndex: 0,
    prompts: shuffle(THINK_ALIKE_PROMPTS),
    submissions: {},
    revealed: false,
    streak: 0,
    bestStreak: 0,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (action.type === 'submit') {
    const word = String(action.word || '').trim().slice(0, 40);
    if (!word) return { error: 'Enter a word' };
    state.submissions[userId] = word;
    if (Object.keys(state.submissions).length >= state.players.length) {
      state.revealed = true;
      const norm = Object.values(state.submissions).map((w) => w.toLowerCase());
      if (norm.length >= 2 && norm.every((w) => w === norm[0])) {
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
      } else {
        state.streak = 0;
      }
    }
    return { state };
  }
  if (action.type === 'next') {
    state.promptIndex = (state.promptIndex + 1) % state.prompts.length;
    state.submissions = {};
    state.revealed = false;
    return { state };
  }
  return { error: 'Invalid action' };
}

export const competitive = false;

export function view(state, userId) {
  return state.revealed ? state : { ...state, submissions: hideOthers(state.submissions, userId, 'hidden') };
}
