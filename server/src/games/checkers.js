// --- CHECKERS HELPERS ---
function createCheckersBoard() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = { color: 'b', king: false };
    }
  }
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = { color: 'r', king: false };
    }
  }
  return board;
}

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    board: createCheckersBoard(),
    turnIndex: 0, // 0 = 'r' (bottom), 1 = 'b' (top)
    players,
    winner: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const { fromR, fromC, toR, toC } = action;
  if ([fromR, fromC, toR, toC].some((v) => !Number.isInteger(v) || v < 0 || v > 7)) {
    return { error: 'Out of bounds' };
  }
  const piece = state.board[fromR][fromC];
  const myColor = state.turnIndex === 0 ? 'r' : 'b';
  if (!piece || piece.color !== myColor) return { error: 'Not your piece' };
  if (state.board[toR][toC] !== null) return { error: 'Target occupied' };

  const dr = toR - fromR;
  const dc = toC - fromC;
  const forward = myColor === 'r' ? -1 : 1;

  if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
    if (!piece.king && dr !== forward) return { error: 'Pieces move forward' };
    state.board[toR][toC] = piece;
    state.board[fromR][fromC] = null;
  } else if (Math.abs(dr) === 2 && Math.abs(dc) === 2) {
    if (!piece.king && Math.sign(dr) !== forward) return { error: 'Must jump forward' };
    const midR = fromR + dr / 2;
    const midC = fromC + dc / 2;
    const mid = state.board[midR][midC];
    if (!mid || mid.color === myColor) return { error: 'No enemy piece to capture' };
    state.board[midR][midC] = null;
    state.board[toR][toC] = piece;
    state.board[fromR][fromC] = null;
  } else {
    return { error: 'Invalid checkers move' };
  }

  if ((myColor === 'r' && toR === 0) || (myColor === 'b' && toR === 7)) {
    state.board[toR][toC].king = true;
  }

  // Check if opponent has any pieces left
  const oppColor = myColor === 'r' ? 'b' : 'r';
  let oppCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.board[r][c]?.color === oppColor) oppCount++;
    }
  }
  if (oppCount === 0) {
    state.winner = userId;
    return { state, matchEnded: true, winnerId: userId, isDraw: false };
  }
  state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
