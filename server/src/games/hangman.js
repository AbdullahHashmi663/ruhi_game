import { secretWordView } from './shared.js';
export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    setterIndex: 0,
    secretWord: null,
    hint: '',
    guessedLetters: [],
    wrongCount: 0,
    maxWrong: 6,
    status: 'setup', // 'setup' | 'playing' | 'won' | 'lost'
    winner: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  const setterId = state.players[state.setterIndex];
  if (action.type === 'set-word') {
    if (userId !== setterId) return { error: 'Only setter sets the word' };
    if (state.status === 'playing') return { error: 'Round already in progress' };
    const w = String(action.word || '').trim().toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 20);
    if (w.replace(/ /g, '').length < 2) return { error: 'Enter a valid word (letters only)' };
    state.secretWord = w;
    state.hint = String(action.hint || '').trim().slice(0, 60);
    state.guessedLetters = [];
    state.wrongCount = 0;
    state.status = 'playing';
    return { state };
  }
  if (action.type === 'guess-letter') {
    if (state.status !== 'playing') return { error: 'Game not active' };
    if (userId === setterId && state.players.length > 1) return { error: 'Guesser picks letters' };
    const letter = String(action.letter || '').toUpperCase().slice(0, 1);
    if (!/^[A-Z]$/.test(letter) || state.guessedLetters.includes(letter)) {
      return { error: 'Invalid or already guessed letter' };
    }
    state.guessedLetters.push(letter);
    if (!state.secretWord.includes(letter)) {
      state.wrongCount += 1;
      if (state.wrongCount >= state.maxWrong) {
        state.status = 'lost';
        state.winner = setterId;
        return { state, matchEnded: true, winnerId: setterId, isDraw: false };
      }
    } else {
      const solved = state.secretWord.split('').every((ch) => ch === ' ' || state.guessedLetters.includes(ch));
      if (solved) {
        state.status = 'won';
        state.winner = userId;
        return { state, matchEnded: true, winnerId: userId, isDraw: false };
      }
    }
    return { state };
  }
  return { error: 'Invalid hangman action' };
}

export const competitive = true;

export const view = secretWordView;
