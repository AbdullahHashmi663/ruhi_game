import { shuffle } from './shared.js';

export function init({ gameId, players, p0, p1, room }) {
  const icons = ['🍓', '🌙', '🎸', '🦊', '🍕', '🚀', '🌸', '💎', '🎮', '☕'];
  const cards = shuffle([...icons, ...icons]).map((icon, idx) => ({
    id: idx,
    icon,
    matchedBy: null,
  }));
  return {
    gameId,
    players,
    cards,
    flipped: [],
    scores: { 0: 0, 1: 0 },
    turnIndex: 0,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  if (action.type === 'clear-flip') {
    state.flipped = [];
    return { state };
  }
  const idx = Number(action.cardIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= state.cards.length) return { error: 'Invalid card' };
  const card = state.cards[idx];
  if (card.matchedBy !== null || state.flipped.includes(idx)) return { error: 'Already flipped' };
  if (state.flipped.length >= 2) {
    state.flipped = [];
  }
  state.flipped.push(idx);
  if (state.flipped.length === 2) {
    const [a, b] = state.flipped;
    if (state.cards[a].icon === state.cards[b].icon) {
      state.cards[a].matchedBy = state.turnIndex;
      state.cards[b].matchedBy = state.turnIndex;
      state.scores[state.turnIndex] += 1;
      state.flipped = [];
      if (state.cards.every((c) => c.matchedBy !== null)) {
        if (state.scores[0] === state.scores[1]) {
          state.isDraw = true;
          return { state, matchEnded: true, winnerId: null, isDraw: true };
        }
        state.winner = state.scores[0] > state.scores[1] ? state.players[0] : state.players[1];
        return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
      }
    } else {
      state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
    }
  }
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
