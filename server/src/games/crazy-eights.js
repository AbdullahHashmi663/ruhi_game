import { shuffle } from './shared.js';

// --- CRAZY EIGHTS HELPERS ---
function createCardDeck() {
  const suits = ['hearts', 'diamonds', 'clubs', 'spades'];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ id: `${rank}-${suit}`, suit, rank });
    }
  }
  return shuffle(deck);
}

export function init({ gameId, players, p0, p1, room }) {
  const deck = createCardDeck();
  const hands = {};
  players.slice(0, 2).forEach((uid) => {
    hands[uid] = deck.splice(0, 7);
  });
  const top = deck.pop();
  return {
    gameId,
    players: players.slice(0, 2),
    deck,
    discard: [top],
    activeSuit: top.suit,
    hands,
    turnIndex: 0,
    winner: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const hand = state.hands[userId] || [];
  const top = state.discard[state.discard.length - 1];
  if (action.type === 'draw') {
    if (state.deck.length === 0 && state.discard.length > 1) {
      const keep = state.discard.pop();
      state.deck = shuffle(state.discard);
      state.discard = [keep];
    }
    if (state.deck.length > 0) {
      hand.push(state.deck.pop());
    }
    state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
    return { state };
  }
  if (action.type === 'play') {
    const idx = hand.findIndex((c) => c.id === action.cardId);
    if (idx === -1) return { error: 'Card not in hand' };
    const card = hand[idx];
    const valid = card.rank === '8' || card.suit === state.activeSuit || card.rank === top.rank;
    if (!valid) return { error: 'Card does not match suit or rank' };
    hand.splice(idx, 1);
    state.discard.push(card);
    state.activeSuit =
      card.rank === '8' && ['hearts', 'diamonds', 'clubs', 'spades'].includes(action.chosenSuit)
        ? action.chosenSuit
        : card.suit;
    if (hand.length === 0) {
      state.winner = userId;
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
    state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
    return { state };
  }
  return { error: 'Invalid card action' };
}

export const competitive = true;

export function view(state, userId) {
  const handCounts = {};
  for (const [uid, cards] of Object.entries(state.hands || {})) handCounts[uid] = cards.length;
  return {
    ...state,
    myHand: state.hands?.[userId] || [],
    handCounts,
    deckCount: state.deck?.length || 0,
    hands: undefined,
    deck: undefined,
  };
}

export function onPlayerAdded(state, uid) {
  if (!state.hands[uid]) state.hands[uid] = state.deck.splice(0, 7);
}

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
