// Sketch Telephone: two chains run at once. Each step you either draw the last guess or guess the
// last drawing, always working on the chain your partner just touched. Watch both chains at the end.
import { sanitizeStroke, shuffle } from './shared.js';
import { DRAW_WORDS } from '../gameCatalog.js';

const STEPS = 4; // draw, guess, draw, guess
const MAX_STROKES = 150;

export function init({ gameId, players }) {
  const words = shuffle(DRAW_WORDS);
  const chainCount = Math.max(1, Math.min(2, players.length));
  return {
    gameId,
    players,
    step: 0,
    chains: Array.from({ length: chainCount }, (_, i) => ({ starter: players[i] ?? null, entries: [{ kind: 'word', text: words[i] }] })),
    drafts: {}, // userId -> strokes in progress
    submitted: {},
    finished: false,
  };
}

// Which chain does this user work on at the current step?
function chainFor(state, userId) {
  const idx = state.players.indexOf(userId);
  if (idx < 0) return -1;
  return state.chains.length === 1 ? 0 : (idx + state.step) % 2;
}

export async function apply(state, userId, action) {
  if (state.finished) return { error: 'All done! Start a new round.' };
  const chainIdx = chainFor(state, userId);
  if (chainIdx < 0) return { error: 'Spectators watch this one' };
  if (state.submitted[userId]) return { error: 'Waiting for your partner' };
  const drawing = state.step % 2 === 0;
  state.drafts[userId] ||= [];

  if (action.type === 'stroke') {
    if (!drawing) return { error: 'This step is a guess' };
    const stroke = sanitizeStroke(action.stroke);
    if (!stroke) return { error: 'Invalid stroke' };
    if (state.drafts[userId].length >= MAX_STROKES) return { error: 'Plenty of detail! Submit it.' };
    state.drafts[userId].push(stroke);
    return { state };
  }
  if (action.type === 'clear') {
    state.drafts[userId] = [];
    return { state };
  }
  if (action.type === 'submit') {
    const entry = drawing
      ? { kind: 'drawing', by: userId, strokes: state.drafts[userId] }
      : { kind: 'guess', by: userId, text: String(action.text || '').trim().slice(0, 40) };
    if (drawing && entry.strokes.length === 0) return { error: 'Draw something first' };
    if (!drawing && entry.text.length < 1) return { error: 'Type your guess' };
    state.submitted[userId] = entry;
    state.drafts[userId] = [];
    if (Object.keys(state.submitted).length < state.chains.length) return { state };

    for (const [uid, e] of Object.entries(state.submitted)) state.chains[chainFor(state, Number(uid))].entries.push(e);
    state.submitted = {};
    state.step += 1;
    if (state.step >= STEPS) state.finished = true;
    return { state };
  }
  return { error: 'Invalid action' };
}

export function view(state, userId) {
  if (state.finished) return { ...state, drafts: undefined };
  const chainIdx = chainFor(state, userId);
  const chain = state.chains[chainIdx];
  return {
    ...state,
    chains: undefined,
    drafts: undefined,
    myDraft: state.drafts[userId] || [],
    myTask: chain ? { kind: state.step % 2 === 0 ? 'draw' : 'guess', from: chain.entries[chain.entries.length - 1] } : null,
    waiting: Boolean(state.submitted[userId]),
    submitted: Object.fromEntries(Object.keys(state.submitted).map((k) => [k, true])),
    totalSteps: STEPS,
  };
}

export const competitive = false;
