// Two Keys: co-op vault cracking. Each player holds different clues to a 4-digit code;
// neither can open the vault alone, so you have to talk it through.
import { randomInt } from 'node:crypto';

const VAULTS = 5;
const ATTEMPTS = 3;
const ORD = ['1st', '2nd', '3rd', '4th'];

function relationClue(target, source, value, sourceValue) {
  const options = [];
  const diff = value - sourceValue;
  if (diff > 0) options.push(`The ${ORD[target]} digit is ${diff} more than the ${ORD[source]} digit.`);
  if (diff < 0) options.push(`The ${ORD[target]} digit is ${-diff} less than the ${ORD[source]} digit.`);
  if (diff === 0) options.push(`The ${ORD[target]} digit is the same as the ${ORD[source]} digit.`);
  if (value === sourceValue * 2) options.push(`The ${ORD[target]} digit is double the ${ORD[source]} digit.`);
  if (value + sourceValue === 10) options.push(`The ${ORD[target]} and ${ORD[source]} digits add up to 10.`);
  return options[randomInt(options.length)];
}

function valueClue(pos, value) {
  const a = randomInt(1, value + 1);
  const forms = [
    `The ${ORD[pos]} digit is ${a} + ${value - a}.`,
    `The ${ORD[pos]} digit is ${value + a} − ${a}.`,
    value % 2 === 0 ? `The ${ORD[pos]} digit is half of ${value * 2}.` : `The ${ORD[pos]} digit is ${value * 3} ÷ 3.`,
  ];
  return forms[randomInt(forms.length)];
}

// Player X knows d1 and how d3 relates to d2; player Y knows d2 and how d4 relates to d1.
export function makeVault() {
  const d = Array.from({ length: 4 }, () => randomInt(1, 10));
  const keyA = [valueClue(0, d[0]), relationClue(2, 1, d[2], d[1])];
  const keyB = [valueClue(1, d[1]), relationClue(3, 0, d[3], d[0])];
  return { code: d.join(''), keys: randomInt(2) ? [keyA, keyB] : [keyB, keyA] };
}

export function init({ gameId, players }) {
  return {
    gameId,
    players,
    vault: makeVault(),
    vaultNumber: 1,
    attemptsLeft: ATTEMPTS,
    opened: 0,
    guesses: [],
    lastResult: null,
    finished: false,
  };
}

export async function apply(state, userId, action) {
  if (action.type !== 'try-code') return { error: 'Invalid action' };
  if (state.finished) return { error: 'All vaults done! Start again for new codes.' };
  const code = String(action.code || '');
  if (!/^[1-9]{4}$/.test(code)) return { error: 'Enter four digits from 1 to 9' };
  const correct = [...code].filter((ch, i) => ch === state.vault.code[i]).length;
  state.guesses.push({ by: userId, code, correct });
  let advance = false;
  if (correct === 4) {
    state.opened += 1;
    state.lastResult = { opened: true, code: state.vault.code };
    advance = true;
  } else {
    state.attemptsLeft -= 1;
    if (state.attemptsLeft <= 0) {
      state.lastResult = { opened: false, code: state.vault.code };
      advance = true;
    }
  }
  if (advance) {
    if (state.vaultNumber >= VAULTS) {
      state.finished = true;
    } else {
      state.vaultNumber += 1;
      state.vault = makeVault();
      state.attemptsLeft = ATTEMPTS;
      state.guesses = [];
    }
  }
  return { state };
}

export function view(state, userId) {
  const idx = Math.max(0, state.players.indexOf(userId));
  const solo = state.players.length < 2;
  return {
    ...state,
    vault: undefined,
    myClues: solo ? [...state.vault.keys[0], ...state.vault.keys[1]] : state.vault.keys[idx] || [],
    totalVaults: VAULTS,
  };
}

export const competitive = false;
