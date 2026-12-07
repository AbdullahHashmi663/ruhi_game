export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    board: Array.from({ length: 6 }, () => Array(7).fill(null)),
    turnIndex: 0,
    players,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const col = Number(action.col);
  if (!Number.isInteger(col) || col < 0 || col > 6) return { error: 'Invalid column' };
  let row = -1;
  for (let r = 5; r >= 0; r--) {
    if (state.board[r][col] === null) {
      row = r;
      break;
    }
  }
  if (row === -1) return { error: 'Column full' };
  const disc = state.turnIndex === 0 ? 'R' : 'Y';
  state.board[row][col] = disc;

  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (const s of [1, -1]) {
      let nr = row + dr * s;
      let nc = col + dc * s;
      while (nr >= 0 && nr < 6 && nc >= 0 && nc < 7 && state.board[nr][nc] === disc) {
        count++;
        nr += dr * s;
        nc += dc * s;
      }
    }
    if (count >= 4) {
      state.winner = userId;
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
  }
  if (state.board[0].every((c) => c !== null)) {
    state.isDraw = true;
    return { state, matchEnded: true, winnerId: null, isDraw: true };
  }
  state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
