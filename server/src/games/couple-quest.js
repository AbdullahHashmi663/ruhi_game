import { COUPLE_QUEST_CHAPTERS } from '../gameCatalog.js';

export function init({ gameId, players, p0, p1, room }) {
  return {
    gameId,
    players,
    chapterIndex: 0,
    heartPoints: 0,
    votes: {},
    lastOutcome: null,
    completed: false,
    chapters: COUPLE_QUEST_CHAPTERS,
  };
}

export async function apply(state, userId, action, { room, pIndex, currentTurnUser }) {
  if (state.completed) return { state };
  const chapter = state.chapters[state.chapterIndex];
  if (!chapter) return { state };
  if (action.type === 'vote') {
    const choice = chapter.choices.find((c) => c.id === action.choiceId);
    if (!choice) return { error: 'Invalid choice' };
    state.votes[userId] = choice.id;
    // Advance when all players in room have voted (or solo test)
    if (Object.keys(state.votes).length >= state.players.length) {
      const picked = chapter.choices.find((c) => c.id === Object.values(state.votes)[0]) || choice;
      const agreed = new Set(Object.values(state.votes)).size === 1 && state.players.length > 1;
      state.heartPoints += picked.reward + (agreed ? 15 : 0);
      state.lastOutcome = `${picked.outcome}${agreed ? ' (+15 Harmony Bonus!)' : ''}`;
      state.votes = {};
      if (state.chapterIndex + 1 >= state.chapters.length) {
        state.completed = true;
      } else {
        state.chapterIndex += 1;
      }
    }
    return { state };
  }
  return { error: 'Invalid Quest action' };
}

export const competitive = false;
