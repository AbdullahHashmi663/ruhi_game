import { TRUTH_OR_DARE_DECK } from '../gameCatalog.js';
import { query } from '../db.js';

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    turnIndex: 0,
    tier: 'sweet',
    mode: null, // 'truth' | 'dare'
    currentPrompt: null,
    completedCount: 0,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (action.type === 'set-tier') {
    if (TRUTH_OR_DARE_DECK[action.tier]) state.tier = action.tier;
    return { state };
  }
  const isMyTurn = state.players.length < 2 || userId === currentTurnUser;
  if (action.type === 'pick') {
    if (!isMyTurn) return { error: 'Not your turn' };
    const mode = action.mode === 'dare' ? 'dare' : 'truth';
    // Only prompts written by people in this room: never surface strangers' custom prompts.
    const { rows: customRows } = await query(
      'SELECT prompt_text FROM custom_prompts WHERE game_id = $1 AND category = $2 AND user_id = ANY($3::int[])',
      ['truth-or-dare', `${state.tier}:${mode}`, room.members.map((m) => m.id)]
    );
    const base = TRUTH_OR_DARE_DECK[state.tier]?.[mode] || TRUTH_OR_DARE_DECK.sweet[mode];
    const pool = [...base, ...customRows.map((r) => r.prompt_text)];
    state.mode = mode;
    state.currentPrompt = pool[Math.floor(Math.random() * pool.length)];
    return { state };
  }
  if (action.type === 'complete') {
    if (!isMyTurn) return { error: 'Not your turn' };
    state.completedCount += 1;
    state.currentPrompt = null;
    state.mode = null;
    state.turnIndex = (state.turnIndex + 1) % Math.max(1, state.players.length);
    return { state };
  }
  return { error: 'Invalid Truth or Dare action' };
}

export const competitive = false;
