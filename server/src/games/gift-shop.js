// Gift Shop: each of you secretly shops for the other on a 100-coin budget, then guesses what
// your partner picked for you. Points for every gift you read right.
import { shuffle } from './shared.js';

const BUDGET = 100;
const ITEMS = [
  ['🌹', 'Single red rose', 10], ['🍫', 'Fancy chocolates', 15], ['📚', 'A novel you’d love', 20], ['🎧', 'Wireless earbuds', 60],
  ['🧦', 'Silly socks', 5], ['🕯️', 'Scented candle', 15], ['🎟️', 'Concert tickets', 70], ['🪴', 'Little plant', 12],
  ['☕', 'Coffee sampler', 18], ['🧩', '1000-piece puzzle', 22], ['💍', 'Tiny silver ring', 55], ['🎨', 'Paint-night kit', 30],
  ['🧸', 'Cuddly bear', 25], ['🍣', 'Sushi dinner', 45], ['📸', 'Instant camera', 50], ['🧖', 'Spa day voucher', 65],
  ['🎮', 'Co-op video game', 40], ['🍰', 'Homemade cake', 8], ['🗺️', 'Weekend trip fund', 90], ['💌', 'Handwritten letter', 0],
];

function newShop() {
  return shuffle(ITEMS)
    .slice(0, 12)
    .map(([emoji, name, price], i) => ({ id: i, emoji, name, price }));
}

export function init({ gameId, players }) {
  return { gameId, players, budget: BUDGET, shop: newShop(), phase: 'shop', baskets: {}, guesses: {}, scores: {}, round: 1, totals: {} };
}

function validIds(state, list) {
  if (!Array.isArray(list)) return null;
  const ids = [...new Set(list.map(Number))];
  return ids.every((id) => state.shop.some((s) => s.id === id)) ? ids : null;
}

export async function apply(state, userId, action) {
  if (!state.players.includes(userId)) return { error: 'Spectators can’t shop' };
  const partner = state.players.find((p) => p !== userId) ?? userId;
  if (action.type === 'buy') {
    if (state.phase !== 'shop' || state.baskets[userId]) return { error: 'Basket already locked in' };
    const ids = validIds(state, action.items);
    if (!ids || ids.length < 1 || ids.length > 5) return { error: 'Pick 1 to 5 gifts' };
    const cost = ids.reduce((sum, id) => sum + state.shop.find((s) => s.id === id).price, 0);
    if (cost > BUDGET) return { error: `Over budget by ${cost - BUDGET} coins` };
    state.baskets[userId] = ids;
    if (Object.keys(state.baskets).length >= state.players.length) state.phase = 'guess';
    return { state };
  }
  if (action.type === 'guess') {
    if (state.phase !== 'guess' || state.guesses[userId]) return { error: 'Not guessing right now' };
    const ids = validIds(state, action.items);
    const need = state.baskets[partner].length;
    if (!ids || ids.length !== need) return { error: `Pick exactly ${need} gift${need > 1 ? 's' : ''}` };
    state.guesses[userId] = ids;
    if (Object.keys(state.guesses).length >= state.players.length) {
      for (const p of state.players) {
        const giver = state.players.find((x) => x !== p) ?? p;
        state.scores[p] = state.guesses[p].filter((id) => state.baskets[giver].includes(id)).length;
        state.totals[p] = (state.totals[p] || 0) + state.scores[p];
      }
      state.phase = 'reveal';
    }
    return { state };
  }
  if (action.type === 'next-round') {
    if (state.phase !== 'reveal') return { error: 'Finish this round first' };
    Object.assign(state, { shop: newShop(), phase: 'shop', baskets: {}, guesses: {}, scores: {}, round: state.round + 1 });
    return { state };
  }
  return { error: 'Invalid action' };
}

export function view(state, userId) {
  if (state.phase === 'reveal') return state;
  const partner = state.players.find((p) => p !== userId) ?? userId;
  return {
    ...state,
    baskets: { [userId]: state.baskets[userId] || null },
    guesses: { [userId]: state.guesses[userId] || null },
    lockedIn: Object.fromEntries(state.players.map((p) => [p, state.phase === 'shop' ? Boolean(state.baskets[p]) : Boolean(state.guesses[p])])),
    partnerGiftCount: state.baskets[partner]?.length ?? null,
  };
}

export const competitive = false;
