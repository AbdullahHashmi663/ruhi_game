// Tiny Kingdom: co-op. Take turns placing the next tile from a shared bag on a 5x5 kingdom.
// Score together; 35 / 45 / 55 points earn 1-3 stars.
import { shuffle } from './shared.js';

const N = 5;
const BAG = { house: 8, tree: 7, well: 4, market: 4, castle: 2 };
export const STAR_THRESHOLDS = [35, 45, 55];

function neighbors(r, c) {
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && a < N && b >= 0 && b < N);
}

export function scoreKingdom(grid) {
  const at = (r, c) => grid[r][c];
  const breakdown = { house: 0, tree: 0, well: 0, market: 0, castle: 0 };
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const t = at(r, c);
      if (!t) continue;
      const adj = neighbors(r, c).map(([a, b]) => at(a, b));
      if (t === 'house') breakdown.house += 1 + adj.filter((x) => x === 'tree').length;
      if (t === 'tree') breakdown.tree += 1;
      if (t === 'well') breakdown.well += 2 * adj.filter((x) => x === 'house').length;
      if (t === 'market') breakdown.market += new Set(adj.filter(Boolean)).size >= 2 ? 3 : 0;
      if (t === 'castle') {
        for (let i = 0; i < N; i++) {
          if (i !== c && at(r, i) === 'house') breakdown.castle += 1;
          if (i !== r && at(i, c) === 'house') breakdown.castle += 1;
        }
      }
    }
  }
  const total = Object.values(breakdown).reduce((a, b) => a + b, 0);
  return { total, breakdown, stars: STAR_THRESHOLDS.filter((t) => total >= t).length };
}

export function init({ gameId, players }) {
  const bag = shuffle(Object.entries(BAG).flatMap(([t, n]) => Array(n).fill(t)));
  return {
    gameId,
    players,
    grid: Array.from({ length: N }, () => Array(N).fill(null)),
    bag,
    turnIndex: 0,
    lastPlaced: null,
    score: scoreKingdom(Array.from({ length: N }, () => Array(N).fill(null))),
    finished: false,
  };
}

export async function apply(state, userId, action, { currentTurnUser }) {
  if (state.finished) return { error: 'The kingdom is complete! Start a new one.' };
  if (action.type !== 'place') return { error: 'Invalid action' };
  if (state.players.length > 1 && userId !== currentTurnUser) return { error: 'Not your turn' };
  const r = Number(action.r);
  const c = Number(action.c);
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= N || c < 0 || c >= N) return { error: 'Invalid cell' };
  if (state.grid[r][c]) return { error: 'That spot is taken' };
  const tile = state.bag.shift();
  state.grid[r][c] = tile;
  state.lastPlaced = { r, c, by: userId };
  state.score = scoreKingdom(state.grid);
  if (state.bag.length === 0) state.finished = true;
  else state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
  return { state };
}

export function view(state) {
  return { ...state, bag: undefined, nextTiles: state.bag.slice(0, 2), tilesLeft: state.bag.length };
}

export const competitive = false;
