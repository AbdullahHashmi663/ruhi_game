export function init({ gameId, players, p0, p1, room }) {
  // pits 0..5 = p0, pit 6 = p0 store, pits 7..12 = p1, pit 13 = p1 store
  return {
    gameId,
    pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    turnIndex: 0,
    players,
    winner: null,
    isDraw: false,
    lastMessage: 'Pick a pit on your side to sow stones.',
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const pit = Number(action.pit);
  const validRange = state.turnIndex === 0 ? pit >= 0 && pit <= 5 : pit >= 7 && pit <= 12;
  if (!validRange || state.pits[pit] === 0) return { error: 'Pick a non-empty pit on your side' };
  let stones = state.pits[pit];
  state.pits[pit] = 0;
  let cur = pit;
  const oppStore = state.turnIndex === 0 ? 13 : 6;
  const myStore = state.turnIndex === 0 ? 6 : 13;
  while (stones > 0) {
    cur = (cur + 1) % 14;
    if (cur === oppStore) continue;
    state.pits[cur] += 1;
    stones--;
  }
  // Capture rule
  const landedOnMySide = state.turnIndex === 0 ? cur >= 0 && cur <= 5 : cur >= 7 && cur <= 12;
  if (landedOnMySide && state.pits[cur] === 1) {
    const oppPit = 12 - cur;
    if (state.pits[oppPit] > 0) {
      state.pits[myStore] += state.pits[oppPit] + 1;
      state.pits[oppPit] = 0;
      state.pits[cur] = 0;
      state.lastMessage = 'Captured opponent stones!';
    }
  }
  const p0Empty = state.pits.slice(0, 6).every((s) => s === 0);
  const p1Empty = state.pits.slice(7, 13).every((s) => s === 0);
  if (p0Empty || p1Empty) {
    for (let i = 0; i < 6; i++) { state.pits[6] += state.pits[i]; state.pits[i] = 0; }
    for (let i = 7; i < 13; i++) { state.pits[13] += state.pits[i]; state.pits[i] = 0; }
    if (state.pits[6] === state.pits[13]) {
      state.isDraw = true;
      return { state, matchEnded: true, winnerId: null, isDraw: true };
    }
    state.winner = state.pits[6] > state.pits[13] ? state.players[0] : state.players[1];
    return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
  }
  if (cur !== myStore && state.players.length > 1) {
    state.turnIndex = 1 - state.turnIndex;
    state.lastMessage = 'Turn passed.';
  } else {
    state.lastMessage = 'Landed in your store — go again!';
  }
  return { state };
}

export const competitive = true;

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
