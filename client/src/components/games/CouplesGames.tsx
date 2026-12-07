import React, { useState } from 'react';
import { Heart, Flame, Sparkles, Plus, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { RoomMember } from '../../types';

interface Props {
  gameState: any;
  userId: number;
  members: RoomMember[];
  onAction: (action: any) => void;
}

export function CouplesGamesView({ gameState, userId, members, onAction }: Props) {
  const [customText, setCustomText] = useState('');
  const [customAdded, setCustomAdded] = useState(false);
  const [thinkWord, setThinkWord] = useState('');
  const [secretWord, setSecretWord] = useState('');
  const [category, setCategory] = useState('');
  const [question, setQuestion] = useState('');
  const [finalGuess, setFinalGuess] = useState('');
  const [quizSelf, setQuizSelf] = useState<number | null>(null);
  const [quizGuess, setQuizGuess] = useState<number | null>(null);

  const getName = (id: number) => members.find((m) => m.id === id)?.display_name || `Player ${id}`;
  const gameId = gameState.gameId;

  // 11. TRUTH OR DARE
  if (gameId === 'truth-or-dare') {
    const tiers = [
      { id: 'sweet', label: 'Sweet 💕' },
      { id: 'funny', label: 'Funny 😂' },
      { id: 'deep', label: 'Deep 🌙' },
      { id: 'flirty', label: 'Flirty 🔥' },
    ];
    const activePlayer = gameState.players[gameState.turnIndex];

    const addCustom = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!customText.trim()) return;
      await apiFetch('/api/prompts', {
        method: 'POST',
        body: JSON.stringify({
          gameId: 'truth-or-dare',
          category: `${gameState.tier}:${gameState.mode || 'truth'}`,
          promptText: customText.trim(),
        }),
      });
      setCustomText('');
      setCustomAdded(true);
      setTimeout(() => setCustomAdded(false), 2000);
    };

    return (
      <div className="max-w-lg mx-auto space-y-5 text-center">
        <div className="flex flex-wrap justify-center gap-2">
          {tiers.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onAction({ type: 'set-tier', tier: t.id })}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                gameState.tier === t.id ? 'bg-[#F25F70] text-white' : 'bg-[#131624] text-[#9CA3BF] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-[#131624] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="text-xs text-[#F5B749] font-semibold">
            {getName(activePlayer)}’s Turn • Completed: {gameState.completedCount}
          </div>

          {!gameState.currentPrompt ? (
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onAction({ type: 'pick', mode: 'truth' })}
                className="flex-1 py-4 rounded-xl bg-[#4FD1A5]/20 border border-[#4FD1A5]/40 text-[#4FD1A5] font-bold hover:bg-[#4FD1A5]/30 cursor-pointer"
              >
                TRUTH 💬
              </button>
              <button
                type="button"
                onClick={() => onAction({ type: 'pick', mode: 'dare' })}
                className="flex-1 py-4 rounded-xl bg-[#F25F70]/20 border border-[#F25F70]/40 text-[#F25F70] font-bold hover:bg-[#F25F70]/30 cursor-pointer"
              >
                DARE 🔥
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 text-xs font-bold uppercase tracking-wider text-[#F5B749]">
                <Flame className="w-3.5 h-3.5" /> {gameState.mode} ({gameState.tier})
              </div>
              <p className="font-display text-xl sm:text-2xl leading-relaxed text-[#F5F3EE]">
                “{gameState.currentPrompt}”
              </p>
              <button
                type="button"
                onClick={() => onAction({ type: 'complete' })}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#4FD1A5] text-[#131624] font-bold hover:opacity-90 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> Done! Next Turn
              </button>
            </div>
          )}
        </div>

        {/* Add Custom Card */}
        <form onSubmit={addCustom} className="flex gap-2">
          <input
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={`Add your own custom ${gameState.tier} card...`}
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#131624] border border-white/10 text-xs text-[#F5F3EE]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {customAdded ? 'Saved!' : 'Add Card'}
          </button>
        </form>
      </div>
    );
  }

  // 12. COUPLE QUEST
  if (gameId === 'couple-quest') {
    const chapter = gameState.chapters[gameState.chapterIndex];
    const myVote = gameState.votes?.[userId];
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center justify-between bg-[#131624] px-4 py-3 rounded-xl border border-white/10">
          <span className="text-sm font-semibold text-[#F5B749]">
            Chapter {Math.min(gameState.chapterIndex + 1, gameState.chapters.length)} of {gameState.chapters.length}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F25F70]">
            <Heart className="w-4 h-4 fill-[#F25F70]" /> {gameState.heartPoints} Heart Points
          </span>
        </div>

        {gameState.lastOutcome && (
          <div className="p-3.5 rounded-xl bg-[#4FD1A5]/15 border border-[#4FD1A5]/35 text-sm text-[#4FD1A5]">
            ✨ {gameState.lastOutcome}
          </div>
        )}

        {gameState.completed ? (
          <div className="bg-[#131624] border border-[#F5B749]/40 rounded-2xl p-6 text-center space-y-3">
            <div className="text-4xl">🏆❤️</div>
            <h3 className="font-display text-2xl font-bold">Couple Quest Complete!</h3>
            <p className="text-sm text-[#9CA3BF]">
              You earned <strong className="text-[#F5B749]">{gameState.heartPoints} Heart Points</strong> together tonight.
            </p>
          </div>
        ) : (
          <div className="bg-[#131624] border border-white/10 rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#F5F3EE]">{chapter.title}</h3>
            <p className="text-sm text-[#9CA3BF] leading-relaxed">{chapter.story}</p>
            <div className="p-3.5 rounded-xl bg-[#F25F70]/12 border border-[#F25F70]/30 text-sm text-[#F5F3EE]">
              <strong className="text-[#F25F70]">Live Challenge:</strong> {chapter.challenge}
            </div>
            <div className="grid gap-2.5 pt-1">
              {chapter.choices.map((ch: any) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onAction({ type: 'vote', choiceId: ch.id })}
                  className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                    myVote === ch.id
                      ? 'bg-[#F5B749]/20 border-[#F5B749] text-[#F5F3EE]'
                      : 'bg-[#1C2035] border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="font-semibold text-sm">{ch.label}</div>
                  <div className="text-xs text-[#9CA3BF] mt-0.5">+{ch.reward} Heart Points</div>
                </button>
              ))}
            </div>
            {myVote && (
              <div className="text-xs text-center text-[#9CA3BF]">
                Choice locked in! Waiting for your partner to pick...
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 13. WOULD YOU RATHER
  if (gameId === 'would-you-rather') {
    const prompt = gameState.prompts[gameState.promptIndex];
    const myPick = gameState.picks?.[userId];
    const matchPct = gameState.rounds > 0 ? Math.round((gameState.matches / gameState.rounds) * 100) : 0;

    return (
      <div className="max-w-xl mx-auto space-y-5 text-center">
        <div className="text-xs text-[#9CA3BF]">
          Rounds: {gameState.rounds} • Couple Sync Rate: <strong className="text-[#4FD1A5]">{matchPct}%</strong>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          {(['a', 'b'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onAction({ type: 'pick', choice: opt })}
              className={`p-6 rounded-2xl border text-base font-semibold transition cursor-pointer ${
                myPick === opt
                  ? 'bg-[#F25F70]/25 border-[#F25F70] text-white'
                  : 'bg-[#131624] border-white/10 hover:border-white/30'
              }`}
            >
              <div className="text-xs uppercase text-[#F5B749] mb-2">Option {opt.toUpperCase()}</div>
              {prompt[opt]}
              {gameState.revealed && (
                <div className="mt-3 flex flex-wrap justify-center gap-1">
                  {Object.entries(gameState.picks)
                    .filter(([, v]) => v === opt)
                    .map(([uid]) => (
                      <span key={uid} className="text-[11px] px-2 py-0.5 rounded-full bg-white/15">
                        {getName(Number(uid))}
                      </span>
                    ))}
                </div>
              )}
            </button>
          ))}
        </div>
        {gameState.revealed && (
          <button
            type="button"
            onClick={() => onAction({ type: 'next' })}
            className="px-6 py-2.5 rounded-xl bg-[#F5B749] text-[#131624] font-bold cursor-pointer"
          >
            Next Question →
          </button>
        )}
      </div>
    );
  }

  // 14. KNOW YOUR PARTNER (QUIZ)
  if (gameId === 'partner-quiz') {
    const prompt = gameState.prompts[gameState.promptIndex];
    const submitted = Boolean(gameState.answers?.[userId]);
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex justify-center gap-4 text-xs font-semibold">
          {gameState.players.map((pid: number) => (
            <span key={pid} className="px-3 py-1 rounded-full bg-[#131624] border border-white/10">
              {getName(pid)}: <strong className="text-[#F5B749]">{gameState.scores?.[pid] || 0}</strong> pts
            </span>
          ))}
        </div>
        <div className="bg-[#131624] border border-white/10 rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-lg font-bold text-center">{prompt.question}</h3>

          {!gameState.revealed ? (
            submitted ? (
              <div className="text-center text-sm text-[#4FD1A5] py-4">
                Answers locked! Waiting for your partner...
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-[#9CA3BF] mb-2">1. Your honest answer:</div>
                  <div className="grid grid-cols-2 gap-2">
                    {prompt.options.map((opt: string, i: number) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setQuizSelf(i)}
                        className={`p-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                          quizSelf === i ? 'bg-[#F25F70]/25 border-[#F25F70]' : 'bg-[#1C2035] border-white/10'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9CA3BF] mb-2">2. What will your partner pick?</div>
                  <div className="grid grid-cols-2 gap-2">
                    {prompt.options.map((opt: string, i: number) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setQuizGuess(i)}
                        className={`p-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                          quizGuess === i ? 'bg-[#F5B749]/25 border-[#F5B749]' : 'bg-[#1C2035] border-white/10'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={quizSelf === null || quizGuess === null}
                  onClick={() => {
                    onAction({ type: 'submit', self: quizSelf, guess: quizGuess });
                    setQuizSelf(null);
                    setQuizGuess(null);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#F25F70] disabled:opacity-40 text-white font-semibold cursor-pointer"
                >
                  Lock In Answers
                </button>
              </div>
            )
          ) : (
            <div className="space-y-3 text-center">
              {Object.entries(gameState.answers).map(([uid, ans]: any) => (
                <div key={uid} className="p-3 rounded-xl bg-[#1C2035] text-xs">
                  <strong>{getName(Number(uid))}</strong> chose{' '}
                  <span className="text-[#4FD1A5]">{prompt.options[ans.self]}</span> & guessed{' '}
                  <span className="text-[#F5B749]">{prompt.options[ans.guess]}</span>
                </div>
              ))}
              <button
                type="button"
                onClick={() => onAction({ type: 'next' })}
                className="px-6 py-2.5 rounded-xl bg-[#F5B749] text-[#131624] font-bold cursor-pointer"
              >
                Next Question →
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 15. THINK ALIKE
  if (gameId === 'think-alike') {
    const prompt = gameState.prompts[gameState.promptIndex];
    const submitted = Boolean(gameState.submissions?.[userId]);
    return (
      <div className="max-w-md mx-auto space-y-5 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#131624] border border-white/10 text-xs">
          <Sparkles className="w-3.5 h-3.5 text-[#F5B749]" />
          Streak: <strong className="text-[#4FD1A5]">{gameState.streak}</strong> (Best: {gameState.bestStreak})
        </div>
        <div className="bg-[#131624] border border-white/10 rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-2xl font-bold">{prompt}</h3>
          {!gameState.revealed ? (
            submitted ? (
              <div className="text-sm text-[#4FD1A5]">Word locked! Waiting for your partner...</div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!thinkWord.trim()) return;
                  onAction({ type: 'submit', word: thinkWord.trim() });
                  setThinkWord('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={thinkWord}
                  onChange={(e) => setThinkWord(e.target.value)}
                  placeholder="Type your word..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#1C2035] border border-white/10 text-sm"
                />
                <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#F25F70] text-white font-semibold cursor-pointer">
                  Lock
                </button>
              </form>
            )
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(gameState.submissions).map(([uid, w]: any) => (
                  <div key={uid} className="p-3 rounded-xl bg-[#1C2035] border border-white/10">
                    <div className="text-[11px] text-[#9CA3BF]">{getName(Number(uid))}</div>
                    <div className="text-lg font-bold text-[#F5B749] mt-1">{w}</div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onAction({ type: 'next' })}
                className="px-6 py-2.5 rounded-xl bg-[#4FD1A5] text-[#131624] font-bold cursor-pointer"
              >
                Next Prompt →
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 16. 20 QUESTIONS
  if (gameId === '20-questions') {
    const isSetter = gameState.players[gameState.setterIndex] === userId;
    const pendingQ = gameState.qa.length > 0 && !gameState.qa[gameState.qa.length - 1].answer;

    if (gameState.status === 'setup') {
      return (
        <div className="max-w-md mx-auto bg-[#131624] border border-white/10 rounded-2xl p-6 text-center space-y-4">
          <h3 className="font-display text-xl font-bold">20 Questions Setup</h3>
          {isSetter ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAction({ type: 'set-word', word: secretWord, category });
                setSecretWord('');
                setCategory('');
              }}
              className="space-y-3"
            >
              <input
                type="text"
                required
                value={secretWord}
                onChange={(e) => setSecretWord(e.target.value)}
                placeholder="Secret person, place, or thing..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1C2035] border border-white/10 text-sm"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category hint (e.g. Food, Movie, Inside Joke)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1C2035] border border-white/10 text-sm"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#F25F70] text-white font-semibold cursor-pointer">
                Start Round
              </button>
            </form>
          ) : (
            <p className="text-sm text-[#9CA3BF]">Waiting for {getName(gameState.players[gameState.setterIndex])} to pick a secret word...</p>
          )}
        </div>
      );
    }

    return (
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center justify-between text-xs bg-[#131624] px-4 py-2.5 rounded-xl border border-white/10">
          <span>Category: <strong className="text-[#F5B749]">{gameState.category || 'Anything'}</strong></span>
          <span>Questions: <strong>{gameState.qa.length}/20</strong></span>
        </div>

        {gameState.secretWord && (
          <div className="text-center text-xs text-[#4FD1A5]">
            Secret Word: <strong>{gameState.secretWord}</strong>
          </div>
        )}

        <div className="bg-[#131624] border border-white/10 rounded-2xl p-4 max-h-60 overflow-y-auto space-y-2">
          {gameState.qa.length === 0 && <div className="text-xs text-[#9CA3BF] text-center py-4">Ask your first yes/no question!</div>}
          {gameState.qa.map((item: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between gap-2 text-sm bg-[#1C2035] px-3 py-2 rounded-xl">
              <span>{idx + 1}. {item.question}</span>
              <span className="font-bold text-[#F5B749] shrink-0">{item.answer || '...'}</span>
            </div>
          ))}
        </div>

        {gameState.status === 'playing' && (
          isSetter ? (
            pendingQ ? (
              <div className="flex justify-center gap-2">
                {['Yes', 'No', 'Maybe'].map((ans) => (
                  <button
                    key={ans}
                    type="button"
                    onClick={() => onAction({ type: 'answer', answer: ans })}
                    className="px-5 py-2.5 rounded-xl bg-[#F5B749] text-[#131624] font-bold cursor-pointer"
                  >
                    {ans}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center text-xs text-[#9CA3BF]">Waiting for your partner’s next question...</div>
            )
          ) : (
            <div className="space-y-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!question.trim()) return;
                  onAction({ type: 'ask', question: question.trim() });
                  setQuestion('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask a yes/no question..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#131624] border border-white/10 text-sm"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#60A5FA] text-[#131624] font-bold cursor-pointer">
                  Ask
                </button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!finalGuess.trim()) return;
                  onAction({ type: 'guess', guess: finalGuess.trim() });
                  setFinalGuess('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={finalGuess}
                  onChange={(e) => setFinalGuess(e.target.value)}
                  placeholder="Ready to guess the secret word?"
                  className="flex-1 px-3 py-2 rounded-xl bg-[#131624] border border-[#4FD1A5]/30 text-sm"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4FD1A5] text-[#131624] font-bold cursor-pointer">
                  Guess!
                </button>
              </form>
            </div>
          )
        )}
      </div>
    );
  }

  return null;
}
