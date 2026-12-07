export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    size: 13,
    board: Array.from({ length: 13 }, () => Array(13).fill(null)),
    turnIndex: 0,
    players,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const { r, c } = action;
  if (r < 0 || r >= state.size || c < 0 || c >= state.size || state.board[r][c] !== null) {
    return { error: 'Invalid cell' };
  }
  const stone = state.turnIndex === 0 ? 'B' : 'W';
  state.board[r][c] = stone;
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (const s of [1, -1]) {
      let nr = r + dr * s;
      let nc = c + dc * s;
      while (nr >= 0 && nr < state.size && nc >= 0 && nc < state.size && state.board[nr][nc] === stone) {
        count++;
        nr += dr * s;
        nc += dc * s;
      }
    }
    if (count >= 5) {
      state.winner = userId;
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
  }
  state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
