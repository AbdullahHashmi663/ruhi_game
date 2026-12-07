import { lockedPicksView } from './shared.js';
export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    scores: { 0: 0, 1: 0 },
    targetScore: 7,
    serverIndex: 0,
    rallyCount: 0,
    picks: {}, // { [uid]: { lane: 'left'|'center'|'right', shot: 'drop'|'clear'|'smash' } }
    lastPlay: null,
    shuttlePos: { side: 0, lane: 'center' },
    winner: null,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.winner) return { error: 'Match over' };
  const lane = ['left', 'center', 'right'].includes(action.lane) ? action.lane : 'center';
  const shot = ['drop', 'clear', 'smash'].includes(action.shot) ? action.shot : 'clear';
  state.picks[userId] = { lane, shot };

  const needed = Math.min(2, state.players.length);
  if (Object.keys(state.picks).length >= needed) {
    const p0 = state.players[0];
    const p1 = state.players[1];
    const a = state.picks[p0];
    const b = p1 ? state.picks[p1] : { lane: ['left', 'center', 'right'][Math.floor(Math.random() * 3)], shot: ['drop', 'clear', 'smash'][Math.floor(Math.random() * 3)] };
    const attackerIdx = state.serverIndex;
    const att = attackerIdx === 0 ? a : b;
    const def = attackerIdx === 0 ? b : a;

    // Smash beats Clear, Clear beats Drop, Drop beats Smash; matching lane defends!
    const beats = { smash: 'clear', clear: 'drop', drop: 'smash' };
    let summary = '';
    if (att.lane === def.lane && beats[def.shot] === att.shot) {
      // Defender counter-wins the point!
      const defIdx = 1 - attackerIdx;
      state.scores[defIdx] += 1;
      state.serverIndex = defIdx;
      state.rallyCount += 1;
      summary = `Counter-smash! Defender read ${att.lane.toUpperCase()} and won the point!`;
    } else if (att.lane !== def.lane || beats[att.shot] === def.shot) {
      // Attacker scores!
      state.scores[attackerIdx] += 1;
      state.rallyCount += 1;
      summary = `Clean ${att.shot.toUpperCase()} to ${att.lane.toUpperCase()}! Point scored!`;
    } else {
      // Rally continues!
      state.rallyCount += 1;
      state.serverIndex = 1 - attackerIdx;
      summary = `Great save on ${att.lane.toUpperCase()}! Rally continues (${state.rallyCount} shots)!`;
    }

    state.shuttlePos = { side: state.serverIndex, lane: att.lane };
    state.lastPlay = { p0: a, p1: b, summary };
    state.picks = {};

    if (state.scores[0] >= state.targetScore || state.scores[1] >= state.targetScore) {
      state.winner = state.scores[0] >= state.targetScore ? p0 : (p1 || p0);
      return { state, matchEnded: true, winnerId: state.winner, isDraw: false };
    }
  }
  return { state };
}

export const competitive = true;

export const view = lockedPicksView;
