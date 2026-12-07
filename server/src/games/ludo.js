export function init({ gameId, players, p0, p1, room }) {
  const activePlayers = players.slice(0, 4);
  const tokens = {};
  activePlayers.forEach((uid) => {
    // -1 = home base, 0..31 = main track steps, 32 = finished
    tokens[uid] = [-1, -1, -1, -1];
  });
  return {
    gameId,
    players: activePlayers,
    tokens,
    turnIndex: 0,
    dice: null,
    mustRoll: true,
    winner: null,
    lastMessage: 'Roll the dice! Roll a 6 to launch a token.',
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  if (action.type === 'roll') {
    if (!state.mustRoll) return { error: 'Move a token first' };
    const roll = Math.floor(Math.random() * 6) + 1;
    state.dice = roll;
    const myTokens = state.tokens[userId];
    const canMove = myTokens.some((pos) => (pos === -1 && roll === 6) || (pos >= 0 && pos < 32 && pos + roll <= 32));
    if (!canMove) {
      state.lastMessage = `Rolled ${roll} — no valid moves!`;
      state.mustRoll = true;
      state.turnIndex = (state.turnIndex + 1) % state.players.length;
    } else {
      state.mustRoll = false;
      state.lastMessage = `Rolled ${roll}! Pick a token to move.`;
    }
    return { state };
  }
  if (action.type === 'move') {
    if (state.mustRoll || !state.dice) return { error: 'Roll the dice first' };
    const idx = Number(action.tokenIndex);
    const myTokens = state.tokens[userId];
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) return { error: 'Invalid token' };
    const pos = myTokens[idx];
    const roll = state.dice;
    if (pos === -1) {
      if (roll !== 6) return { error: 'Need a 6 to launch from base' };
      myTokens[idx] = 0;
    } else if (pos + roll <= 32) {
      myTokens[idx] = pos + roll;
    } else {
      return { error: 'Overshoots finish' };
    }
    if (myTokens.every((p) => p === 32)) {
      state.winner = userId;
      state.lastMessage = 'All 4 tokens reached Home!';
      return { state, matchEnded: true, winnerId: userId, isDraw: false };
    }
    state.mustRoll = true;
    if (roll !== 6) {
      state.turnIndex = (state.turnIndex + 1) % state.players.length;
    } else {
      state.lastMessage = 'Bonus roll for rolling a 6!';
    }
    return { state };
  }
  return { error: 'Invalid Ludo action' };
}

export const competitive = true;

export function onPlayerAdded(state, uid) {
  if (!state.tokens[uid]) state.tokens[uid] = [-1, -1, -1, -1];
}

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
