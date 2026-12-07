import { secretWordView } from './shared.js';
export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    setterIndex: 0,
    secretWord: null,
    category: '',
    qa: [], // { question, answer: 'Yes'|'No'|'Maybe'|null }
    status: 'setup', // 'setup' | 'playing' | 'won' | 'lost'
    winner: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  const setterId = state.players[state.setterIndex];
  if (action.type === 'set-word') {
    if (userId !== setterId) return { error: 'Only setter can set the secret word' };
    if (state.status === 'playing') return { error: 'Round already in progress' };
    const w = String(action.word || '').trim().slice(0, 40);
    const cat = String(action.category || 'Anything').trim().slice(0, 30);
    if (!w) return { error: 'Enter a secret word' };
    state.secretWord = w;
    state.category = cat;
    state.status = 'playing';
    state.qa = [];
    return { state };
  }
  if (action.type === 'ask') {
    if (state.status !== 'playing') return { error: 'No active round' };
    if (userId === setterId && state.players.length > 1) return { error: 'Only guesser can ask' };
    const q = String(action.question || '').trim().slice(0, 140);
    if (!q || state.qa.length >= 20) return { error: 'Invalid question' };
    state.qa.push({ question: q, answer: null });
    return { state };
  }
  if (action.type === 'answer') {
    if (userId !== setterId) return { error: 'Only setter can answer' };
    const last = state.qa[state.qa.length - 1];
    if (!last || last.answer) return { error: 'No pending question' };
    last.answer = ['Yes', 'No', 'Maybe'].includes(action.answer) ? action.answer : 'Maybe';
    if (state.qa.length >= 20) {
      state.status = 'lost';
      state.winner = setterId;
      return { state, matchEnded: true, winnerId: setterId, isDraw: false };
    }
    return { state };
  }
  if (action.type === 'guess') {
    if (state.status !== 'playing') return { error: 'No active round' };
    if (userId === setterId && state.players.length > 1) return { error: 'Only guesser can guess' };
    const raw = String(action.guess || '').trim().slice(0, 40);
    const g = raw.toLowerCase();
    if (!g || state.qa.length >= 20) return { error: 'Invalid guess' };
    if (state.secretWord && g === state.secretWord.toLowerCase()) {
      state.status = 'won';
      state.winner = userId;
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
    state.qa.push({ question: `Guess: "${raw}"`, answer: 'Wrong!' });
    if (state.qa.length >= 20) {
      state.status = 'lost';
      state.winner = setterId;
      return { state, matchEnded: true, winnerId: setterId, isDraw: false };
    }
    return { state };
  }
  return { error: 'Invalid action' };
}

export const competitive = true;

export const view = secretWordView;
