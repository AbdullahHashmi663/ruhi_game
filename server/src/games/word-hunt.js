import { shuffle } from './shared.js';

// --- WORD HUNT HELPERS ---
function generateBoggleGrid() {
  const vowels = 'AEIOU';
  const consonants = 'BCDFGHLMNPRSTWY';
  const grid = [];
  for (let i = 0; i < 16; i++) {
    const pool = i % 3 === 0 ? vowels : consonants;
    grid.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return shuffle(grid);
}

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    grid: generateBoggleGrid(),
    startedAt: Date.now(),
    durationSec: 60,
    wordsByPlayer: Object.fromEntries(players.map((id) => [id, []])),
    scores: Object.fromEntries(players.map((id) => [id, 0])),
    finished: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (action.type === 'submit-word') {
    const elapsed = (Date.now() - state.startedAt) / 1000;
    if (elapsed > state.durationSec + 2) {
      state.finished = true;
      return { state };
    }
    const word = String(action.word || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (word.length < 3 || word.length > 16) return { error: 'Word must be 3+ letters' };
    const list = state.wordsByPlayer[userId] || [];
    if (list.includes(word)) return { error: 'Already submitted' };
    // Verify letters exist in grid counts
    const available = [...state.grid];
    for (const ch of word) {
      const idx = available.indexOf(ch);
      if (idx === -1) return { error: 'Letters not on board' };
      available.splice(idx, 1);
    }
    list.push(word);
    state.wordsByPlayer[userId] = list;
    state.scores[userId] = (state.scores[userId] || 0) + (word.length - 2) * 10;
    return { state };
  }
  if (action.type === 'finish') {
    state.finished = true;
    return { state };
  }
  return { error: 'Invalid word hunt action' };
}

export const competitive = false;

export function onPlayerAdded(state, uid) {
  if (!state.wordsByPlayer[uid]) {
    state.wordsByPlayer[uid] = [];
    state.scores[uid] = 0;
  }
}
