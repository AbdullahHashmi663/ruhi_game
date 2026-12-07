import { GAMES } from './games/index.js';

export function isCompetitiveGame(gameId) {
  return Boolean(GAMES[gameId]?.competitive);
}

export function hasPublicMoves(gameId) {
  return Boolean(GAMES[gameId]?.publicMoves);
}

const COLS = 'ABCDEFGHIJKLMNO';
const square = (r, c) => `${COLS[c] ?? '?'}${Number(r) + 1}`;

// Short human-readable description of a public move for the move history.
export function describeMove(action) {
  if (action.type === 'push') return `pushed in from the ${action.side}, line ${Number(action.line) + 1}`;
  if (action.type === 'roll') return 'rolled the die';
  if (action.type === 'move') return `moved token ${Number(action.tokenIndex) + 1}`;
  if (action.type === 'play') return 'played a card';
  if (action.type === 'draw') return 'drew a card';
  if (typeof action.from === 'string' && typeof action.to === 'string') return `${action.from} → ${action.to}`;
  if (action.fromR !== undefined) return `${square(action.fromR, action.fromC)} → ${square(action.toR, action.toC)}`;
  if (action.kind === 'h' || action.kind === 'v') return `drew a ${action.kind === 'h' ? 'horizontal' : 'vertical'} line`;
  if (action.index !== undefined) return `took cell ${Number(action.index) + 1}`;
  if (action.col !== undefined) return `dropped in column ${Number(action.col) + 1}`;
  if (action.pit !== undefined) return `sowed pit ${Number(action.pit) + 1}`;
  if (action.cardIndex !== undefined) return 'flipped a card';
  if (action.r !== undefined && action.c !== undefined) return `played ${square(action.r, action.c)}`;
  return 'moved';
}

const MOVE_FIELDS = ['index', 'col', 'r', 'c', 'kind', 'from', 'to', 'fromR', 'fromC', 'toR', 'toC', 'pit', 'side', 'line'];

export function createInitialGameState(gameId, room, playerOrder) {
  const players = playerOrder || room.members.map((m) => m.id);
  const game = GAMES[gameId];
  if (!game) return { gameId, players, error: 'Unknown game' };
  return game.init({ gameId, players, p0: players[0] || null, p1: players[1] || null, room });
}

export function getStateForUser(state, userId) {
  if (!state) return null;
  const view = GAMES[state.gameId]?.view;
  return view ? view(state, userId) : state;
}

export async function applyGameAction(state, userId, action, room) {
  if (!state || !action || typeof action !== 'object') {
    return { error: 'Invalid action' };
  }
  const game = GAMES[state.gameId];
  if (!game) return { error: 'Unsupported game' };
  if (state.timedOut) return { error: 'Game over: time ran out' };

  // A second member who arrives after the game started joins as player two.
  if (state.players.length < 2 && room.members.length >= 2) {
    const newMember = room.members.find((m) => !state.players.includes(m.id));
    if (newMember) {
      state.players.push(newMember.id);
      game.onPlayerAdded?.(state, newMember.id);
    }
  }

  const pIndex = state.players.indexOf(userId);
  const currentTurnUser = state.players[state.turnIndex];
  const res = await game.apply(state, userId, action, { room, pIndex, currentTurnUser });

  if (!res.error && game.publicMoves) {
    const lastMove = { by: userId };
    for (const key of MOVE_FIELDS) if (action[key] !== undefined) lastMove[key] = action[key];
    state.lastMove = lastMove;
    state.moveLog = [...(state.moveLog || []).slice(-59), { by: userId, text: describeMove(action) }];
  }
  return res;
}
