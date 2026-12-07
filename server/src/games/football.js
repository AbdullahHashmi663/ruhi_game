import { lockedPicksView } from './shared.js';
export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    kickerIndex: 0,
    round: 1,
    maxRounds: 5,
    scores: { 0: 0, 1: 0 },
    history: { 0: [], 1: [] }, // 'goal' | 'save'
    picks: {}, // { [uid]: 'tl'|'tc'|'tr'|'bl'|'br' }
    lastKick: null,
    winner: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner) return { error: 'Shootout finished' };
  const zone = ['tl', 'tc', 'tr', 'bl', 'br'].includes(action.zone) ? action.zone : null;
  if (!zone) return { error: 'Pick a target zone' };
  state.picks[userId] = zone;

  const needed = Math.min(2, state.players.length);
  if (Object.keys(state.picks).length >= needed) {
    const kickerIdx = state.kickerIndex;
    const keeperIdx = 1 - kickerIdx;
    const kickerId = state.players[kickerIdx];
    const keeperId = state.players[keeperIdx];
    const kickZone = state.picks[kickerId] || zone;
    const diveZone = keeperId ? state.picks[keeperId] : ['tl', 'tc', 'tr', 'bl', 'br'][Math.floor(Math.random() * 5)];

    const saved = kickZone === diveZone;
    if (!saved) {
      state.scores[kickerIdx] += 1;
    }
    state.history[kickerIdx].push(saved ? 'save' : 'goal');
    state.lastKick = {
      kickerIdx,
      kickZone,
      diveZone,
      saved,
      summary: saved ? 'WHAT A SAVE! Keeper guessed the exact corner!' : 'GOOOAL! Top-class finish!',
    };
    state.picks = {};

    // Advance turn / round
    if (kickerIdx === 1) {
      const r = state.round;
      if (r >= state.maxRounds && state.scores[0] !== state.scores[1]) {
        state.winner = state.scores[0] > state.scores[1] ? state.players[0] : (state.players[1] || state.players[0]);
        return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
      }
      state.round += 1;
    }
    state.kickerIndex = 1 - kickerIdx;
  }
  return { state };
}

export const competitive = true;

export const view = lockedPicksView;
