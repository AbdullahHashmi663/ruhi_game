import { Chess } from 'chess.js';

export function init({ gameId, players, p0, p1, room }) {
  const chess = new Chess();
  return {
    gameId,
    fen: chess.fen(),
    turnIndex: 0, // 0 = white, 1 = black
    players,
    history: [],
    status: 'playing',
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const chess = new Chess(state.fen);
  try {
    const move = chess.move({
      from: String(action.from || ''),
      to: String(action.to || ''),
      promotion: action.promotion || 'q',
    });
    if (!move) return { error: 'Illegal chess move' };
    state.fen = chess.fen();
    state.history.push(move.san);
    if (chess.isCheckmate()) {
      state.status = 'checkmate';
      state.winner = userId;
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
    if (chess.isDraw() || chess.isStalemate()) {
      state.status = 'draw';
      state.isDraw = true;
      return { state, matchEnded: true, winnerId: null, isDraw: true };
    }
    state.status = chess.isCheck() ? 'check' : 'playing';
    state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
    return { state };
  } catch {
    return { error: 'Illegal chess move' };
  }
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
