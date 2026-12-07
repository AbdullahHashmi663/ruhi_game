import { shuffle, hideOthers } from './shared.js';
import { PARTNER_QUIZ_PROMPTS } from '../gameCatalog.js';

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    promptIndex: 0,
    prompts: shuffle(PARTNER_QUIZ_PROMPTS),
    answers: {}, // { [uid]: { self: idx, guessPartner: idx } }
    revealed: false,
    scores: Object.fromEntries(players.map((id) => [id, 0])),
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (action.type === 'submit') {
    const self = Number(action.self);
    const guess = Number(action.guess);
    if (self < 0 || self > 3 || guess < 0 || guess > 3) return { error: 'Invalid option' };
    state.answers[userId] = { self, guess };
    if (Object.keys(state.answers).length >= Math.min(2, state.players.length)) {
      state.revealed = true;
      if (state.players.length >= 2) {
        const [a, b] = state.players;
        if (state.answers[a]?.guess === state.answers[b]?.self) state.scores[a] = (state.scores[a] || 0) + 1;
        if (state.answers[b]?.guess === state.answers[a]?.self) state.scores[b] = (state.scores[b] || 0) + 1;
      }
    }
    return { state };
  }
  if (action.type === 'next') {
    state.promptIndex = (state.promptIndex + 1) % state.prompts.length;
    state.answers = {};
    state.revealed = false;
    return { state };
  }
  return { error: 'Invalid quiz action' };
}

export const competitive = false;

export function view(state, userId) {
  return state.revealed ? state : { ...state, answers: hideOthers(state.answers, userId, { submitted: true }) };
}

export function onPlayerAdded(state, uid) {
  if (state.scores[uid] === undefined) state.scores[uid] = 0;
}
