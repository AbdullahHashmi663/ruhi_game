import { shuffle } from './shared.js';

export function init({ gameId, players, p0, p1, room }) {
  // 4x4 cooperative tile swap puzzle (indices 0..15)
  let tiles = Array.from({ length: 16 }, (_, i) => i);
  tiles = shuffle(tiles);
  if (tiles.every((v, i) => v === i)) {
    [tiles[0], tiles[1]] = [tiles[1], tiles[0]];
  }
  return {
    gameId,
    players,
    themeIndex: 0, // 0: Starlight Coast, 1: Autumn Lanterns, 2: Cozy Café, 3: Sakura Night
    tiles,
    moves: 0,
    solved: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (action.type === 'theme') {
    state.themeIndex = Number(action.themeIndex) % 4;
    return { state };
  }
  if (action.type === 'swap') {
    const a = Number(action.a);
    const b = Number(action.b);
    if (a < 0 || a > 15 || b < 0 || b > 15 || a === b) return { error: 'Invalid swap' };
    [state.tiles[a], state.tiles[b]] = [state.tiles[b], state.tiles[a]];
    state.moves += 1;
    state.solved = state.tiles.every((v, i) => v === i);
    return { state };
  }
  return { error: 'Invalid puzzle action' };
}

export const competitive = false;
