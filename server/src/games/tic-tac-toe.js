export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    board: Array(9).fill(null),
    turnIndex: 0,
    players,
    winner: null,
    winLine: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const idx = Number(action.index);
  if (!Number.isInteger(idx) || idx < 0 || idx > 8 || state.board[idx] !== null) {
    return { error: 'Invalid cell' };
  }
  const mark = state.turnIndex === 0 ? 'X' : 'O';
  state.board[idx] = mark;
  const lines = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6],
  ];
  for (const line of lines) {
    if (line.every((i) => state.board[i] === mark)) {
      state.winner = userId;
      state.winLine = line;
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
  }
  if (state.board.every((c) => c !== null)) {
    state.isDraw = true;
    return { state, matchEnded: true, winnerId: null, isDraw: true };
  }
  state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
