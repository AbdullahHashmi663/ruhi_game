import { shuffle, hideOthers } from './shared.js';
import { WOULD_YOU_RATHER_PROMPTS } from '../gameCatalog.js';

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    promptIndex: 0,
    prompts: shuffle(WOULD_YOU_RATHER_PROMPTS),
    picks: {},
    revealed: false,
    matches: 0,
    rounds: 0,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (action.type === 'pick') {
    if (action.choice !== 'a' && action.choice !== 'b') return { error: 'Invalid choice' };
    state.picks[userId] = action.choice;
    if (Object.keys(state.picks).length >= state.players.length) {
      state.revealed = true;
      state.rounds += 1;
      const vals = Object.values(state.picks);
      if (vals.length >= 2 && vals.every((v) => v === vals[0])) {
        state.matches += 1;
      }
    }
    return { state };
  }
  if (action.type === 'next') {
    state.promptIndex = (state.promptIndex + 1) % state.prompts.length;
    state.picks = {};
    state.revealed = false;
    return { state };
  }
  return { error: 'Invalid action' };
}

export const competitive = false;

export function view(state, userId) {
  return state.revealed ? state : { ...state, picks: hideOthers(state.picks, userId, 'hidden') };
}
