// Love Letters Relay: write a story together one sentence at a time. Each of you has a secret
// twist word to sneak in. At the end, guess your partner's word.
import { randomInt } from 'node:crypto';
import { shuffle } from './shared.js';

const SENTENCES_EACH = 4;
const TWIST_WORDS = [
  'pineapple', 'volcano', 'penguin', 'thunder', 'velvet', 'compass', 'lantern', 'cinnamon', 'galaxy', 'umbrella',
  'waffle', 'dragon', 'meadow', 'saxophone', 'glitter', 'harbor', 'avocado', 'telescope', 'blanket', 'firefly',
  'marble', 'tornado', 'cupcake', 'violin', 'iceberg', 'jellyfish', 'kite', 'moonbeam', 'origami', 'paprika',
];
const OPENERS = [
  'It was the night the power went out across the whole city...',
  'The letter arrived three years late, smelling faintly of the sea...',
  'Nobody expected the bakery to have a secret door...',
  'On our first trip together, the map was upside down the entire time...',
];

function containsWord(text, word) {
  return new RegExp(`\\b${word}s?\\b`, 'i').test(text);
}

export function init({ gameId, players }) {
  const words = shuffle(TWIST_WORDS);
  const secretWords = Object.fromEntries(players.map((p, i) => [p, words[i]]));
  const options = Object.fromEntries(
    players.map((p, i) => {
      const partner = players[(i + 1) % players.length];
      return [p, shuffle([secretWords[partner], ...words.slice(2 + i * 3, 5 + i * 3)])];
    })
  );
  return {
    gameId,
    players,
    opener: OPENERS[randomInt(OPENERS.length)],
    sentences: [],
    turnIndex: 0,
    phase: 'write',
    secretWords,
    options,
    guesses: {},
    scores: null,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { currentTurnUser }) {
  if (action.type === 'add-sentence') {
    if (state.phase !== 'write') return { error: 'The story is finished' };
    if (state.players.length > 1 && userId !== currentTurnUser) return { error: 'Not your turn' };
    const text = String(action.text || '').trim().slice(0, 160);
    if (text.length < 3) return { error: 'Write a sentence' };
    state.sentences.push({ by: userId, text });
    if (state.sentences.length >= SENTENCES_EACH * state.players.length) state.phase = 'guess';
    else state.turnIndex = state.players.length > 1 ? 1 - state.turnIndex : 0;
    return { state };
  }
  if (action.type === 'guess') {
    if (state.phase !== 'guess') return { error: 'Not time to guess yet' };
    if (state.guesses[userId]) return { error: 'You already guessed' };
    const guess = String(action.word || '');
    if (!state.options[userId]?.includes(guess)) return { error: 'Pick one of the options' };
    state.guesses[userId] = guess;
    if (Object.keys(state.guesses).length < state.players.length) return { state };

    state.phase = 'reveal';
    state.scores = {};
    state.players.forEach((p, i) => {
      const partner = state.players[(i + 1) % state.players.length];
      const sneaked = state.sentences.some((s) => s.by === p && containsWord(s.text, state.secretWords[p]));
      const spotted = state.guesses[partner] === state.secretWords[p];
      const guessedRight = state.guesses[p] === state.secretWords[partner];
      state.scores[p] = { sneaked, spotted, guessedRight, total: (sneaked ? (spotted ? 1 : 2) : 0) + (guessedRight ? 1 : 0) };
    });
    if (state.players.length < 2) return { state };
    const [a, b] = state.players;
    if (state.scores[a].total === state.scores[b].total) {
      state.isDraw = true;
      return { state, matchEnded: true, winnerId: null, isDraw: true };
    }
    state.winner = state.scores[a].total > state.scores[b].total ? a : b;
    return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
  }
  return { error: 'Invalid action' };
}

export function view(state, userId) {
  if (state.phase === 'reveal') return { ...state, mySecretWord: state.secretWords[userId], myOptions: state.options[userId] };
  return {
    ...state,
    secretWords: undefined,
    options: undefined,
    mySecretWord: state.secretWords[userId],
    myOptions: state.options[userId] || [],
    guesses: Object.fromEntries(Object.keys(state.guesses).map((uid) => [uid, Number(uid) === userId ? state.guesses[uid] : 'hidden'])),
  };
}

export const competitive = true;
