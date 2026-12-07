// --- REVERSI HELPERS ---
function createReversiBoard() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  b[3][3] = 'W';
  b[3][4] = 'B';
  b[4][3] = 'B';
  b[4][4] = 'W';
  return b;
}

function getReversiFlips(board, r, c, color) {
  if (board[r][c] !== null) return [];
  const opp = color === 'B' ? 'W' : 'B';
  const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  const allFlips = [];
  for (const [dr, dc] of dirs) {
    const line = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === color) {
      allFlips.push(...line);
    }
  }
  return allFlips;
}

function hasAnyReversiMove(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (getReversiFlips(board, r, c, color).length > 0) return true;
    }
  }
  return false;
}

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    board: createReversiBoard(),
    turnIndex: 0, // 0 = B, 1 = W
    players,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const { r, c } = action;
  const color = state.turnIndex === 0 ? 'B' : 'W';
  const flips = getReversiFlips(state.board, r, c, color);
  if (flips.length === 0) return { error: 'Illegal Reversi move' };
  state.board[r][c] = color;
  for (const [fr, fc] of flips) state.board[fr][fc] = color;

  const oppColor = color === 'B' ? 'W' : 'B';
  if (hasAnyReversiMove(state.board, oppColor)) {
    state.turnIndex = 1 - state.turnIndex;
  } else if (!hasAnyReversiMove(state.board, color)) {
    let b = 0, w = 0;
    for (const row of state.board) for (const cell of row) { if (cell === 'B') b++; if (cell === 'W') w++; }
    if (b === w) {
      state.isDraw = true;
      return { state, matchEnded: true, winnerId: null, isDraw: true };
    }
    state.winner = b > w ? state.players[0] : state.players[1];
    return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
  }
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
