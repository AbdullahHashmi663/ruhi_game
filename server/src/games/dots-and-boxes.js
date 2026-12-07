export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    size: 4, // 4x4 boxes (5x5 dots)
    hLines: Array.from({ length: 5 }, () => Array(4).fill(null)),
    vLines: Array.from({ length: 4 }, () => Array(5).fill(null)),
    boxes: Array.from({ length: 4 }, () => Array(4).fill(null)),
    scores: { 0: 0, 1: 0 },
    turnIndex: 0,
    players,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const { kind, r, c } = action;
  if (kind === 'h') {
    if (state.hLines[r]?.[c] !== null) return { error: 'Line taken' };
    state.hLines[r][c] = state.turnIndex;
  } else if (kind === 'v') {
    if (state.vLines[r]?.[c] !== null) return { error: 'Line taken' };
    state.vLines[r][c] = state.turnIndex;
  } else {
    return { error: 'Invalid line' };
  }

  let scored = 0;
  for (let br = 0; br < state.size; br++) {
    for (let bc = 0; bc < state.size; bc++) {
      if (
        state.boxes[br][bc] === null &&
        state.hLines[br][bc] !== null &&
        state.hLines[br + 1][bc] !== null &&
        state.vLines[br][bc] !== null &&
        state.vLines[br][bc + 1] !== null
      ) {
        state.boxes[br][bc] = state.turnIndex;
        state.scores[state.turnIndex] += 1;
        scored++;
      }
    }
  }
  const totalBoxes = state.size * state.size;
  if (state.scores[0] + state.scores[1] === totalBoxes) {
    if (state.scores[0] === state.scores[1]) {
      state.isDraw = true;
      return { state, matchEnded: true, winnerId: null, isDraw: true };
    }
    state.winner = state.scores[0] > state.scores[1] ? state.players[0] : state.players[1];
    return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
  }
  if (scored === 0 && state.players.length > 1) {
    state.turnIndex = 1 - state.turnIndex;
  }
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
