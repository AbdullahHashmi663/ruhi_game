// Pebble Duel: 5x5 board. On your turn, slide a pebble in from any edge; it pushes the whole
// row/column one step and the pebble at the far end falls off. Win with 4 in a line or 5 captures.
const N = 5;
const SIDES = ['top', 'bottom', 'left', 'right'];
const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

function lineCells(side, line) {
  const cells = [];
  for (let i = 0; i < N; i++) {
    if (side === 'top') cells.push([i, line]);
    if (side === 'bottom') cells.push([N - 1 - i, line]);
    if (side === 'left') cells.push([line, i]);
    if (side === 'right') cells.push([line, N - 1 - i]);
  }
  return cells; // ordered from the entry edge to the far edge
}

function findLine(board, color) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (board[r][c] !== color) continue;
      for (const [dr, dc] of dirs) {
        const cells = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (rr < 0 || rr >= N || cc < 0 || cc >= N || board[rr][cc] !== color) break;
          cells.push([rr, cc]);
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return null;
}

export function init({ gameId, players }) {
  return {
    gameId,
    players,
    board: Array.from({ length: N }, () => Array(N).fill(null)),
    turnIndex: 0,
    captures: [0, 0],
    lastPush: null,
    moveCount: 0,
    winner: null,
    winLine: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (action.type !== 'push') return { error: 'Invalid action' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const side = action.side;
  const line = Number(action.line);
  if (!SIDES.includes(side) || !Number.isInteger(line) || line < 0 || line >= N) return { error: 'Invalid push' };
  if (state.lastPush && state.lastPush.line === line && state.lastPush.side === OPPOSITE[side]) {
    return { error: 'You can’t push straight back on the line your partner just pushed' };
  }

  const me = state.turnIndex;
  const cells = lineCells(side, line);
  const values = cells.map(([r, c]) => state.board[r][c]);
  const fallen = values[N - 1];
  const shifted = [me, ...values.slice(0, N - 1)];
  cells.forEach(([r, c], i) => {
    state.board[r][c] = shifted[i];
  });
  if (fallen !== null && fallen !== me) state.captures[me] += 1;
  state.lastPush = { side, line, by: userId };
  state.moveCount += 1;

  const opp = 1 - me;
  const myLine = findLine(state.board, me);
  const oppLine = findLine(state.board, opp);
  if (myLine || state.captures[me] >= 5) {
    state.winner = userId;
    state.winLine = myLine;
    return { state, matchEnded: true, winnerId: userId, isDraw: false };
  }
  if (oppLine && state.players[opp] !== undefined) {
    state.winner = state.players[opp];
    state.winLine = oppLine;
    return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
  }
  if (state.moveCount >= 80) {
    state.isDraw = true;
    return { state, matchEnded: true, winnerId: null, isDraw: true };
  }
  state.turnIndex = state.players.length > 1 ? opp : 0;
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
