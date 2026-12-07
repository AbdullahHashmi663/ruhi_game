import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:1/test';
const { applyGameAction, createInitialGameState, getStateForUser, isCompetitiveGame } = await import('../src/gameEngine.js');
const { makeVault } = await import('../src/games/two-keys.js');
const { scoreKingdom } = await import('../src/games/tiny-kingdom.js');

const A = 1;
const B = 2;
const room = { members: [{ id: A }, { id: B }] };
const start = (id) => createInitialGameState(id, room);
const act = (s, u, a) => applyGameAction(s, u, a, room);

test('pebble duel: pushes shift the line, capture off the far edge, no instant push-back', async () => {
  const s = start('pebble-duel');
  await act(s, A, { type: 'push', side: 'left', line: 0 });
  assert.deepEqual(s.board[0], [0, null, null, null, null]);
  await act(s, B, { type: 'push', side: 'left', line: 0 });
  assert.deepEqual(s.board[0], [1, 0, null, null, null]);
  assert.match((await act(s, A, { type: 'push', side: 'right', line: 0 })).error, /push straight back/);
  // fill row 0 so a pebble falls off
  s.board[0] = [1, 1, 1, 1, 0];
  s.turnIndex = 1;
  s.lastPush = null;
  await act(s, B, { type: 'push', side: 'left', line: 0 });
  assert.equal(s.captures[1], 1);
});

test('pebble duel: four in a line wins for the pusher', async () => {
  const s = start('pebble-duel');
  s.board[4] = [0, 0, 0, null, null];
  const res = await act(s, A, { type: 'push', side: 'right', line: 4 });
  // right push enters at col 4 and shifts left: [0,0,0,null,0] -> no line yet, then fill
  assert.equal(res.matchEnded, undefined);
  s.board[4] = [0, 0, 0, 1, null]; // left push -> [0,0,0,0,1]
  s.turnIndex = 0;
  s.lastPush = null;
  const win = await act(s, A, { type: 'push', side: 'left', line: 4 });
  assert.equal(win.winnerId, A);
  assert.equal(isCompetitiveGame('pebble-duel'), true);
});

test('tiny kingdom: scoring rules and full-bag finish', async () => {
  const g = Array.from({ length: 5 }, () => Array(5).fill(null));
  g[0][0] = 'house'; g[0][1] = 'tree'; g[1][0] = 'well'; g[1][1] = 'market'; g[0][4] = 'castle';
  const sc = scoreKingdom(g);
  assert.equal(sc.breakdown.house, 2);
  assert.equal(sc.breakdown.well, 2);
  assert.equal(sc.breakdown.market, 3);
  assert.equal(sc.breakdown.castle, 1);
  const s = start('tiny-kingdom');
  let turn = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    assert.equal((await act(s, [A, B][turn], { type: 'place', r, c })).error, undefined);
    turn = 1 - turn;
  }
  assert.equal(s.finished, true);
  assert.equal(getStateForUser(s, A).bag, undefined);
});

function solutions(clues) {
  const ord = { '1st': 0, '2nd': 1, '3rd': 2, '4th': 3 };
  const preds = clues.map((t) => {
    let m;
    if ((m = t.match(/The (\w+) digit is (\d+) \+ (\d+)\./))) return (d) => d[ord[m[1]]] === +m[2] + +m[3];
    if ((m = t.match(/The (\w+) digit is (\d+) − (\d+)\./))) return (d) => d[ord[m[1]]] === m[2] - m[3];
    if ((m = t.match(/The (\w+) digit is half of (\d+)\./))) return (d) => d[ord[m[1]]] === m[2] / 2;
    if ((m = t.match(/The (\w+) digit is (\d+) ÷ 3\./))) return (d) => d[ord[m[1]]] === m[2] / 3;
    if ((m = t.match(/The (\w+) digit is (\d+) more than the (\w+) digit\./))) return (d) => d[ord[m[1]]] === d[ord[m[3]]] + +m[2];
    if ((m = t.match(/The (\w+) digit is (\d+) less than the (\w+) digit\./))) return (d) => d[ord[m[1]]] === d[ord[m[3]]] - m[2];
    if ((m = t.match(/The (\w+) digit is the same as the (\w+) digit\./))) return (d) => d[ord[m[1]]] === d[ord[m[2]]];
    if ((m = t.match(/The (\w+) digit is double the (\w+) digit\./))) return (d) => d[ord[m[1]]] === 2 * d[ord[m[2]]];
    if ((m = t.match(/The (\w+) and (\w+) digits add up to 10\./))) return (d) => d[ord[m[1]]] + d[ord[m[2]]] === 10;
    throw new Error('unparsed clue: ' + t);
  });
  const out = [];
  for (let n = 0; n < 9 ** 4; n++) {
    const d = [0, 1, 2, 3].map((i) => (Math.floor(n / 9 ** i) % 9) + 1);
    if (preds.every((p) => p(d))) out.push(d.join(''));
  }
  return out;
}

test('two keys: every vault needs both players and has exactly one answer', () => {
  for (let i = 0; i < 200; i++) {
    const v = makeVault();
    assert.deepEqual(solutions([...v.keys[0], ...v.keys[1]]), [v.code]);
    assert.ok(solutions(v.keys[0]).length > 1 && solutions(v.keys[1]).length > 1);
  }
});

test('two keys: players only see their own clues', async () => {
  const s = start('two-keys');
  const a = getStateForUser(s, A);
  const b = getStateForUser(s, B);
  assert.equal(a.vault, undefined);
  assert.notDeepEqual(a.myClues, b.myClues);
  const res = await act(s, A, { type: 'try-code', code: s.vault.code });
  assert.equal(res.error, undefined);
  assert.equal(s.opened, 1);
});

test('memory lane: orders stay hidden until both submit, then sync is scored', async () => {
  const s = start('memory-lane');
  for (const [u, t] of [[A, 'first date'], [A, 'beach trip'], [B, 'moving in'], [B, 'puppy']]) await act(s, u, { type: 'add-memory', text: t });
  assert.equal(s.phase, 'order');
  const ids = s.memories.map((m) => m.id);
  await act(s, A, { type: 'submit-order', order: ids });
  assert.equal(getStateForUser(s, B).orders[A], 'hidden');
  await act(s, B, { type: 'submit-order', order: [ids[1], ids[0], ids[2], ids[3]] });
  assert.equal(s.result.exact, 2);
  assert.equal(s.result.syncPercent, 83);
});

test('hot or cold: treasure hidden from the seeker, fewer guesses wins', async () => {
  const s = start('hot-cold');
  await act(s, A, { type: 'hide', r: 5, c: 5 });
  assert.equal(getStateForUser(s, B).treasure, null);
  await act(s, B, { type: 'seek', r: 0, c: 0 });
  assert.equal(s.guesses[0].heat, 'cold');
  await act(s, B, { type: 'seek', r: 5, c: 5 }); // B used 2
  await act(s, B, { type: 'next-round' });
  await act(s, B, { type: 'hide', r: 1, c: 1 });
  await act(s, A, { type: 'seek', r: 9, c: 9 });
  await act(s, A, { type: 'seek', r: 8, c: 8 });
  const end = await act(s, A, { type: 'seek', r: 1, c: 1 }); // A used 3
  assert.equal(end.winnerId, B);
});

test('love letters: sneaking your word unnoticed scores most', async () => {
  const s = start('love-letters');
  for (let i = 0; i < 8; i++) {
    const u = s.players[s.turnIndex];
    await act(s, u, { type: 'add-sentence', text: i === 0 && u === A ? `We found a ${s.secretWords[A]} there.` : 'And then it rained.' });
  }
  assert.equal(getStateForUser(s, B).secretWords, undefined);
  const wrong = s.options[B].find((w) => w !== s.secretWords[A]);
  await act(s, B, { type: 'guess', word: wrong });
  const end = await act(s, A, { type: 'guess', word: s.secretWords[B] });
  assert.equal(s.scores[A].total, 3);
  assert.equal(end.winnerId, A);
});

test('mirror draw: the other half stays hidden until both are done', async () => {
  const s = start('mirror-draw');
  await act(s, A, { type: 'stroke', stroke: { points: [[1, 1], [2, 2]] } });
  assert.equal(getStateForUser(s, B).strokes[A].length, 0);
  await act(s, A, { type: 'done' });
  await act(s, B, { type: 'done' });
  assert.equal(getStateForUser(s, B).strokes[A].length, 1);
});

test('sketch telephone: two chains alternate players and finish after 4 steps', async () => {
  const s = start('sketch-telephone');
  const line = { points: [[0, 0], [5, 5]] };
  for (let step = 0; step < 4; step++) {
    for (const u of [A, B]) {
      if (step % 2 === 0) await act(s, u, { type: 'stroke', stroke: line });
      await act(s, u, { type: 'submit', text: `guess${step}` });
    }
  }
  assert.equal(s.finished, true);
  assert.deepEqual(s.chains.map((c) => c.entries.map((e) => e.by ?? null)), [[null, A, B, A, B], [null, B, A, B, A]]);
});

test('gift shop: budget enforced, picks hidden, guesses scored', async () => {
  const s = start('gift-shop');
  const pricey = [...s.shop].sort((a, b) => b.price - a.price).slice(0, 5).map((x) => x.id);
  if (s.shop.filter((x) => pricey.includes(x.id)).reduce((t, x) => t + x.price, 0) > 100) {
    assert.match((await act(s, A, { type: 'buy', items: pricey })).error, /Over budget/);
  }
  const cheap = [...s.shop].sort((a, b) => a.price - b.price).slice(0, 2).map((x) => x.id);
  await act(s, A, { type: 'buy', items: cheap });
  assert.equal(getStateForUser(s, B).baskets[A], undefined);
  await act(s, B, { type: 'buy', items: [cheap[0]] });
  await act(s, B, { type: 'guess', items: cheap });
  await act(s, A, { type: 'guess', items: [cheap[1]] });
  assert.deepEqual(s.scores, { [A]: 0, [B]: 2 });
});

test('sync tap: countdown is relative and bad offsets are discarded', async () => {
  const s = start('sync-tap');
  await act(s, A, { type: 'ready' });
  await act(s, B, { type: 'ready' });
  const v = getStateForUser(s, A);
  assert.equal(v.startAt, undefined);
  assert.ok(v.startsInMs > 3000 && v.startsInMs <= 3500);
  await act(s, A, { type: 'submit', offsets: [0, 0, 0, 0, 0, 0, 0, 0] });
  await act(s, B, { type: 'submit', offsets: [9999, 'x', 30, 30, 30, 30, 30, 30] });
  assert.equal(s.results[B].offsets[0], null);
  assert.equal(s.results[A].score, 800);
  assert.equal(s.togetherMs, 30);
});

test('couple stats: streaks, favorite game and totals from match history', async () => {
  const { summarizeMatches } = await import('../src/db.js');
  const now = new Date().toISOString();
  const m = (game, winner, draw = false) => ({ game_id: game, player_a: A, player_b: B, winner_id: draw ? null : winner, is_draw: draw, created_at: now, opponent_name: 'Bob' });
  // most recent first: W W L W W W D
  const [s] = summarizeMatches(A, [m('chess', A), m('chess', A), m('gomoku', B), m('chess', A), m('chess', A), m('reversi', A), m('chess', null, true)]);
  assert.equal(s.played, 7);
  assert.deepEqual([s.wins, s.losses, s.draws], [5, 1, 1]);
  assert.deepEqual(s.currentStreak, { result: 'win', count: 2 });
  assert.equal(s.bestWinStreak, 3);
  assert.deepEqual(s.favoriteGame, { gameId: 'chess', played: 5 });
});
