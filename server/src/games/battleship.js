// --- BATTLESHIP HELPERS ---
function generateRandomFleet() {
  const grid = Array.from({ length: 8 }, () => Array(8).fill(0));
  const lengths = [4, 3, 3, 2, 2];
  let shipId = 1;
  for (const len of lengths) {
    let placed = false;
    let tries = 0;
    while (!placed && tries < 200) {
      tries++;
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? 8 : 8 - len + 1));
      const c = Math.floor(Math.random() * (horiz ? 8 - len + 1 : 8));
      let ok = true;
      for (let i = 0; i < len; i++) {
        if (grid[r + (horiz ? 0 : i)][c + (horiz ? i : 0)] !== 0) {
          ok = false;
          break;
        }
      }
      if (ok) {
        for (let i = 0; i < len; i++) {
          grid[r + (horiz ? 0 : i)][c + (horiz ? i : 0)] = shipId;
        }
        shipId++;
        placed = true;
      }
    }
  }
  return grid;
}

export function init({ gameId, players, p0, p1, room }) {
  const fleets = {};
  const shots = {};
  if (p0) {
    fleets[p0] = generateRandomFleet();
    shots[p0] = Array.from({ length: 8 }, () => Array(8).fill(null));
  }
  if (p1) {
    fleets[p1] = generateRandomFleet();
    shots[p1] = Array.from({ length: 8 }, () => Array(8).fill(null));
  }
  return {
    gameId,
    players,
    fleets,
    shots, // shots[shooterId][r][c] = 'hit' | 'miss'
    turnIndex: 0,
    winner: null,
    lastMessage: 'Both fleets deployed! Fire on the enemy grid.',
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner) return { error: 'Game over' };
  if (userId !== currentTurnUser) return { error: 'Not your turn' };
  const oppId = state.players.find((id) => id !== userId);
  if (!oppId) return { error: 'Waiting for opponent' };
  const { r, c } = action;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r > 7 || c < 0 || c > 7) {
    return { error: 'Invalid coordinates' };
  }
  if (state.shots[userId][r][c] !== null) return { error: 'Already fired there' };
  const hit = state.fleets[oppId][r][c] > 0;
  state.shots[userId][r][c] = hit ? 'hit' : 'miss';
  state.lastMessage = hit ? 'Direct HIT! Fire again!' : 'Splash! Miss.';

  // Check if all enemy ships hit
  let remaining = 0;
  for (let rr = 0; rr < 8; rr++) {
    for (let cc = 0; cc < 8; cc++) {
      if (state.fleets[oppId][rr][cc] > 0 && state.shots[userId][rr][cc] !== 'hit') {
        remaining++;
      }
    }
  }
  if (remaining === 0) {
    state.winner = userId;
    state.lastMessage = 'All enemy ships sunk!';
    return { state, matchEnded: true, winnerId: userId, isDraw: false };
  }
  if (!hit) {
    state.turnIndex = 1 - state.turnIndex;
  }
  return { state };
}

export const competitive = true;

export function view(state, userId) {
  const oppId = state.players.find((id) => id !== userId);
  return {
    ...state,
    myFleet: state.fleets[userId] || null,
    myShots: state.shots[userId] || null,
    enemyShotsOnMe: oppId ? state.shots[oppId] || null : null,
    fleets: undefined,
    shots: undefined,
  };
}

export function onPlayerAdded(state, uid) {
  if (!state.fleets[uid]) {
    state.fleets[uid] = generateRandomFleet();
    state.shots[uid] = Array.from({ length: 8 }, () => Array(8).fill(null));
  }
}

// Moves are visible to everyone, so they can be logged, highlighted and undone.
export const publicMoves = true;
