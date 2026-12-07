import { lockedPicksView } from './shared.js';
export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    innings: 1, // 1 or 2
    batterIndex: 0,
    ballsBowled: 0,
    maxBalls: 6,
    wickets: 0,
    maxWickets: 2,
    runs: { 0: 0, 1: 0 },
    target: null,
    picks: {}, // { [uid]: 1..6 }
    ballLog: [],
    lastBall: null,
    winner: null,
    isDraw: false,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner || state.isDraw) return { error: 'Match over' };
  const num = Number(action.num);
  if (!Number.isInteger(num) || num < 1 || num > 6) return { error: 'Pick a number from 1 to 6' };
  state.picks[userId] = num;

  const needed = Math.min(2, state.players.length);
  if (Object.keys(state.picks).length >= needed) {
    const batIdx = state.batterIndex;
    const bowlIdx = 1 - batIdx;
    const batId = state.players[batIdx];
    const bowlId = state.players[bowlIdx];
    const batNum = state.picks[batId] || num;
    const bowlNum = bowlId ? state.picks[bowlId] : Math.floor(Math.random() * 6) + 1;

    state.ballsBowled += 1;
    let out = false;
    if (batNum === bowlNum) {
      out = true;
      state.wickets += 1;
      state.ballLog.push('W');
      state.lastBall = { batNum, bowlNum, out: true, summary: `OUT! Both picked ${batNum}!` };
    } else {
      state.runs[batIdx] += batNum;
      state.ballLog.push(String(batNum));
      state.lastBall = {
        batNum,
        bowlNum,
        out: false,
        summary: batNum === 6 ? 'MASSIVE SIX! 6 runs!' : batNum === 4 ? 'CRACKING FOUR! 4 runs!' : `${batNum} run${batNum > 1 ? 's' : ''} scored!`,
      };
    }
    state.picks = {};

    // Check chase completion in 2nd innings
    if (state.innings === 2 && state.runs[batIdx] >= state.target) {
      state.winner = batId;
      return { state, matchEnded: true, winnerId: batId, isDraw: false };
    }

    // Check end of innings
    const inningsOver = state.wickets >= state.maxWickets || state.ballsBowled >= state.maxBalls;
    if (inningsOver) {
      if (state.innings === 1) {
        state.target = state.runs[batIdx] + 1;
        state.innings = 2;
        state.batterIndex = 1 - batIdx;
        state.ballsBowled = 0;
        state.wickets = 0;
        state.ballLog = [];
      } else {
        if (state.runs[0] === state.runs[1]) {
          state.isDraw = true;
          return { state, matchEnded: true, winnerId: null, isDraw: true };
        }
        state.winner = state.runs[0] > state.runs[1] ? state.players[0] : (state.players[1] || state.players[0]);
        return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
      }
    }
  }
  return { state };
}

export const competitive = true;

export const view = lockedPicksView;
