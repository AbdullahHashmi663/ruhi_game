// Helpers shared by several games.

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Drawing strokes come straight from clients: bound their size and shape.
export const MAX_STROKE_POINTS = 1500;

export function sanitizeStroke(stroke) {
  if (!stroke || typeof stroke !== 'object' || !Array.isArray(stroke.points)) return null;
  const color = typeof stroke.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(stroke.color) ? stroke.color : '#F5F3EE';
  const width = Math.min(40, Math.max(1, Number(stroke.width) || 4));
  const points = [];
  for (const pt of stroke.points.slice(0, MAX_STROKE_POINTS)) {
    if (!Array.isArray(pt)) return null;
    const x = Number(pt[0]);
    const y = Number(pt[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    points.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  }
  return points.length >= 2 ? { color, width, points } : null;
}

// Per-player views: hide whatever the other player must not see yet.
export function secretWordView(state, userId) {
  const setterId = state.players[state.setterIndex];
  const revealed = state.status === 'won' || state.status === 'lost' || setterId === userId;
  const maskedWord =
    state.gameId === 'hangman' && state.secretWord
      ? state.secretWord
          .split('')
          .map((ch) => (ch === ' ' || state.guessedLetters.includes(ch) ? ch : '_'))
          .join('')
      : null;
  return {
    ...state,
    secretWord: revealed ? state.secretWord : null,
    maskedWord,
    wordLength: state.secretWord ? state.secretWord.length : 0,
  };
}

export function hideOthers(map, userId, placeholder) {
  return Object.fromEntries(Object.entries(map || {}).map(([uid, val]) => [uid, Number(uid) === userId ? val : placeholder]));
}

export function lockedPicksView(state, userId) {
  return { ...state, picks: hideOthers(state.picks, userId, 'locked') };
}
