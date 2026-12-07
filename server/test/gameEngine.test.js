import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:1/test'; // pool is lazy; these tests never query
const { applyGameAction, createInitialGameState, getStateForUser, isCompetitiveGame } = await import('../src/gameEngine.js');

const A = 1;
const B = 2;
const room = () => ({ members: [{ id: A }, { id: B }] });
const start = (gameId) => {
  const r = room();
  return { r, state: createInitialGameState(gameId, r) };
};
const act = (state, userId, action, r) => applyGameAction(state, userId, action, r);

test('tic-tac-toe: turn order, win detection and game-over lock', async () => {
  const { r, state } = start('tic-tac-toe');
  assert.equal((await act(state, B, { index: 0 }, r)).error, 'Not your turn');
  for (const [uid, index] of [[A, 0], [B, 3], [A, 1], [B, 4]]) {
    assert.equal((await act(state, uid, { index }, r)).error, undefined);
  }
  assert.equal((await act(state, B, { index: 1 }, r)).error, 'Not your turn');
  assert.equal((await act(state, A, { index: 3 }, r)).error, "Invalid cell");
  const win = await act(state, A, { index: 2 }, r);
  assert.equal(win.matchEnded, true);
  assert.equal(win.winnerId, A);
  assert.equal((await act(state, B, { index: 5 }, r)).error, 'Game over');
});

test('20 questions: setter cannot guess their own word', async () => {
  const { r, state } = start('20-questions');
  await act(state, A, { type: 'set-word', word: 'Paris' }, r);
  const res = await act(state, A, { type: 'guess', guess: 'paris' }, r);
  assert.equal(res.error, 'Only guesser can guess');
  assert.equal(state.winner, null);
});

test('20 questions: secret word is locked mid-round and running out of questions ends the match', async () => {
  const { r, state } = start('20-questions');
  await act(state, A, { type: 'set-word', word: 'Paris' }, r);
  assert.equal((await act(state, A, { type: 'set-word', word: 'Rome' }, r)).error, 'Round already in progress');
  let last;
  for (let i = 0; i < 20; i++) {
    await act(state, B, { type: 'ask', question: `q${i}?` }, r);
    last = await act(state, A, { type: 'answer', answer: 'No' }, r);
  }
  assert.equal(last.matchEnded, true);
  assert.equal(last.winnerId, A);
});

test('20 questions: correct guess wins for the guesser', async () => {
  const { r, state } = start('20-questions');
  await act(state, A, { type: 'set-word', word: 'Paris' }, r);
  const res = await act(state, B, { type: 'guess', guess: ' PARIS ' }, r);
  assert.equal(res.winnerId, B);
});

test('draw & guess: strokes are sanitized and a word can only be guessed once', async () => {
  const { r, state } = start('draw-and-guess');
  assert.equal((await act(state, A, { type: 'stroke', stroke: { points: 'nope' } }, r)).error, 'Invalid stroke');
  const huge = Array.from({ length: 5000 }, (_, i) => [i, i]);
  await act(state, A, { type: 'stroke', stroke: { color: 'url(javascript:x)', width: 999, points: huge } }, r);
  const s = state.strokes[0];
  assert.equal(s.points.length, 1500);
  assert.equal(s.color, '#F5F3EE');
  assert.equal(s.width, 40);

  await act(state, B, { type: 'guess', guess: state.word }, r);
  const scored = state.scores[B];
  assert.match((await act(state, B, { type: 'guess', guess: state.word }, r)).error, /Already guessed/);
  assert.equal(state.scores[B], scored);
});

test('hangman: word cannot be swapped mid-round', async () => {
  const { r, state } = start('hangman');
  await act(state, A, { type: 'set-word', word: 'apple' }, r);
  assert.equal((await act(state, A, { type: 'set-word', word: 'zzz' }, r)).error, 'Round already in progress');
});

test('truth or dare: only the player whose turn it is can pick or complete', async () => {
  const { r, state } = start('truth-or-dare');
  const other = state.players[1 - state.turnIndex];
  assert.equal((await act(state, other, { type: 'pick', mode: 'truth' }, r)).error, 'Not your turn');
  assert.equal((await act(state, other, { type: 'complete' }, r)).error, 'Not your turn');
});

test('battleship: opponents never receive each other\'s fleets', () => {
  const { state } = start('battleship');
  const view = getStateForUser(state, A);
  assert.equal(view.fleets, undefined);
  assert.deepEqual(view.myFleet, state.fleets[A]);
});

test('competitive flag covers scored games only', () => {
  assert.equal(isCompetitiveGame('chess'), true);
  assert.equal(isCompetitiveGame('truth-or-dare'), false);
});
