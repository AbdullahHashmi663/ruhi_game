// Memory Lane: each of you adds two shared memories, then you both secretly put all of them in
// date order. The reveal shows how in sync your timelines are.
import { randomBytes } from 'node:crypto';

const PER_PLAYER = 2;

export function init({ gameId, players }) {
  return { gameId, players, phase: 'collect', memories: [], orders: {}, round: 1, result: null, history: [] };
}

function scoreOrders(a, b) {
  const exact = a.filter((id, i) => b[i] === id).length;
  let agreeingPairs = 0;
  let pairs = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      pairs += 1;
      if (b.indexOf(a[i]) < b.indexOf(a[j])) agreeingPairs += 1;
    }
  }
  return { exact, syncPercent: Math.round((agreeingPairs / pairs) * 100) };
}

export async function apply(state, userId, action) {
  const needed = PER_PLAYER * Math.max(1, state.players.length);
  if (action.type === 'add-memory') {
    if (state.phase !== 'collect') return { error: 'Memories are locked in for this round' };
    const text = String(action.text || '').trim().slice(0, 60);
    if (text.length < 2) return { error: 'Describe the memory in a few words' };
    if (state.memories.filter((m) => m.by === userId).length >= PER_PLAYER) return { error: `You've added your ${PER_PLAYER}` };
    state.memories.push({ id: randomBytes(4).toString('hex'), text, by: userId });
    if (state.memories.length >= needed) state.phase = 'order';
    return { state };
  }
  if (action.type === 'submit-order') {
    if (state.phase !== 'order') return { error: 'Not ordering yet' };
    const ids = state.memories.map((m) => m.id);
    const order = Array.isArray(action.order) ? action.order.map(String) : [];
    if (order.length !== ids.length || new Set(order).size !== ids.length || !order.every((id) => ids.includes(id))) {
      return { error: 'Order every memory exactly once' };
    }
    state.orders[userId] = order;
    if (Object.keys(state.orders).length >= state.players.length) {
      const [a, b] = state.players.map((p) => state.orders[p]);
      state.result = b ? scoreOrders(a, b) : { exact: ids.length, syncPercent: 100 };
      state.history.push(state.result.syncPercent);
      state.phase = 'reveal';
    }
    return { state };
  }
  if (action.type === 'next-round') {
    if (state.phase !== 'reveal') return { error: 'Finish this round first' };
    Object.assign(state, { phase: 'collect', memories: [], orders: {}, result: null, round: state.round + 1 });
    return { state };
  }
  return { error: 'Invalid action' };
}

export function view(state, userId) {
  if (state.phase === 'reveal') return state;
  return {
    ...state,
    orders: Object.fromEntries(Object.entries(state.orders).map(([uid, o]) => [uid, Number(uid) === userId ? o : 'hidden'])),
  };
}

export const competitive = false;
