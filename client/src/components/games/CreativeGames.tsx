import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { RoomMember } from '../../types';

interface Props {
  gameState: any;
  userId: number;
  members: RoomMember[];
  onAction: (action: any) => void;
}

const SUIT_SYMBOLS: Record<string, { sym: string; color: string }> = {
  hearts: { sym: '♥', color: '#F25F70' },
  diamonds: { sym: '♦', color: '#F25F70' },
  clubs: { sym: '♣', color: '#F5F3EE' },
  spades: { sym: '♠', color: '#F5F3EE' },
};

const PUZZLE_THEMES = [
  { name: 'Starlight Coast', stops: ['#0F172A', '#312E81', '#F25F70', '#F5B749'] },
  { name: 'Autumn Lanterns', stops: ['#27161B', '#7C2D12', '#EA580C', '#FDE047'] },
  { name: 'Mint Lagoon', stops: ['#064E3B', '#0F766E', '#2DD4BF', '#A7F3D0'] },
  { name: 'Sakura Twilight', stops: ['#1E1B4B', '#701A75', '#EC4899', '#FBCFE8'] },
];

export function CreativeGamesView({ gameState, userId, members, onAction }: Props) {
  const [brushColor, setBrushColor] = useState('#F5F3EE');
  const [guessInput, setGuessInput] = useState('');
  const [wordHuntInput, setWordHuntInput] = useState('');
  const [hangWord, setHangWord] = useState('');
  const [hangHint, setHangHint] = useState('');
  const [chosenSuit, setChosenSuit] = useState('hearts');
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(60);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const pointsRef = useRef<[number, number][]>([]);

  const getName = (id: number) => members.find((m) => m.id === id)?.display_name || `Player ${id}`;
  const gameId = gameState.gameId;

  // Redraw synced canvas for Draw & Guess
  useEffect(() => {
    if (gameId !== 'draw-and-guess') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#131624';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of gameState.strokes || []) {
      if (!s.points || s.points.length < 2) continue;
      ctx.strokeStyle = s.color || '#F5F3EE';
      ctx.lineWidth = s.width || 4;
      ctx.beginPath();
      ctx.moveTo(s.points[0][0], s.points[0][1]);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i][0], s.points[i][1]);
      }
      ctx.stroke();
    }
  }, [gameId, gameState.strokes]);

  // Countdown for Word Hunt
  useEffect(() => {
    if (gameId !== 'word-hunt') return;
    const id = setInterval(() => {
      const rem = Math.max(0, Math.ceil(gameState.durationSec - (Date.now() - gameState.startedAt) / 1000));
      setTimeLeft(rem);
    }, 500);
    return () => clearInterval(id);
  }, [gameId, gameState.durationSec, gameState.startedAt]);

  // 17. DRAW & GUESS
  if (gameId === 'draw-and-guess') {
    const isDrawer = gameState.players[gameState.drawerIndex] === userId;

    const getPos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
      const rect = e.currentTarget.getBoundingClientRect();
      return [
        Math.round(((e.clientX - rect.left) / rect.width) * 560),
        Math.round(((e.clientY - rect.top) / rect.height) * 340),
      ];
    };

    const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawer || gameState.guessedBy) return;
      drawingRef.current = true;
      pointsRef.current = [getPos(e)];
    };

    const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current || !isDrawer) return;
      const pt = getPos(e);
      pointsRef.current.push(pt);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx && pointsRef.current.length >= 2) {
        const prev = pointsRef.current[pointsRef.current.length - 2];
        ctx.strokeStyle = brushColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1]);
        ctx.lineTo(pt[0], pt[1]);
        ctx.stroke();
      }
    };

    const onPointerUp = () => {
      if (!drawingRef.current || !isDrawer) return;
      drawingRef.current = false;
      if (pointsRef.current.length >= 2) {
        onAction({ type: 'stroke', stroke: { color: brushColor, width: 4, points: pointsRef.current } });
      }
      pointsRef.current = [];
    };

    return (
      <div className="max-w-xl mx-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131624] px-4 py-2.5 rounded-xl border border-white/10 text-xs">
          <span>
            Round {gameState.round} • Drawer: <strong className="text-[#F5B749]">{getName(gameState.players[gameState.drawerIndex])}</strong>
          </span>
          <span>
            {isDrawer || gameState.guessedBy ? (
              <>Word: <strong className="text-[#4FD1A5] uppercase tracking-wider">{gameState.word}</strong></>
            ) : (
              <>Hint: <strong className="tracking-[0.25em]">{gameState.wordHint}</strong> ({gameState.wordLength})</>
            )}
          </span>
        </div>

        <canvas
          ref={canvasRef}
          width={560}
          height={340}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          className="w-full rounded-2xl border border-white/15 touch-none cursor-crosshair bg-[#131624]"
        />

        {isDrawer && !gameState.guessedBy && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {['#F5F3EE', '#F25F70', '#F5B749', '#4FD1A5', '#60A5FA', '#A78BFA'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setBrushColor(col)}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                    brushColor === col ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => onAction({ type: 'clear' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        )}

        {gameState.guessedBy ? (
          <div className="p-4 rounded-xl bg-[#4FD1A5]/20 border border-[#4FD1A5]/40 text-center space-y-2">
            <div className="font-bold text-[#4FD1A5]">
              🎉 {getName(gameState.guessedBy)} guessed “{gameState.word}”!
            </div>
            <button
              type="button"
              onClick={() => onAction({ type: 'next-round' })}
              className="px-5 py-2 rounded-xl bg-[#F5B749] text-[#131624] font-bold text-sm cursor-pointer"
            >
              Swap Drawer & Next Round
            </button>
          </div>
        ) : (
          !isDrawer && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!guessInput.trim()) return;
                onAction({ type: 'guess', guess: guessInput.trim() });
                setGuessInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                placeholder="Type your guess..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-sm"
              />
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#F25F70] text-white font-semibold cursor-pointer">
                Guess
              </button>
            </form>
          )
        )}
      </div>
    );
  }

  // 18. WORD HUNT
  if (gameId === 'word-hunt') {
    const myWords: string[] = gameState.wordsByPlayer?.[userId] || [];
    return (
      <div className="max-w-md mx-auto space-y-4 text-center">
        <div className="flex justify-between items-center bg-[#131624] px-4 py-2.5 rounded-xl border border-white/10 text-sm">
          <span>⏱️ <strong className="text-[#F5B749]">{timeLeft}s</strong></span>
          <div className="flex gap-3 text-xs">
            {gameState.players.map((pid: number) => (
              <span key={pid}>{getName(pid)}: <strong>{gameState.scores?.[pid] || 0}</strong></span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5 max-w-[280px] mx-auto">
          {gameState.grid.map((letter: string, idx: number) => (
            <button
              key={idx}
              type="button"
              onClick={() => setWordHuntInput((v) => v + letter)}
              className="aspect-square rounded-xl bg-[#252A44] hover:bg-[#F5B749] hover:text-[#131624] font-display text-2xl font-bold border border-white/10 transition cursor-pointer"
            >
              {letter}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!wordHuntInput.trim()) return;
            onAction({ type: 'submit-word', word: wordHuntInput.trim() });
            setWordHuntInput('');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={wordHuntInput}
            onChange={(e) => setWordHuntInput(e.target.value.toUpperCase())}
            placeholder="Tap tiles or type 3+ letter word..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#131624] border border-white/10 text-sm uppercase tracking-wider"
          />
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#4FD1A5] text-[#131624] font-bold cursor-pointer">
            Submit
          </button>
        </form>

        <div className="flex flex-wrap justify-center gap-1.5">
          {myWords.map((w) => (
            <span key={w} className="px-2.5 py-1 rounded-lg bg-[#131624] text-xs text-[#4FD1A5] font-semibold">
              {w}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // 19. HANGMAN DUEL
  if (gameId === 'hangman') {
    const isSetter = gameState.players[gameState.setterIndex] === userId;
    if (gameState.status === 'setup') {
      return (
        <div className="max-w-md mx-auto bg-[#131624] border border-white/10 rounded-2xl p-6 text-center space-y-4">
          <h3 className="font-display text-xl font-bold">Hangman Duel</h3>
          {isSetter ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAction({ type: 'set-word', word: hangWord, hint: hangHint });
                setHangWord('');
                setHangHint('');
              }}
              className="space-y-3"
            >
              <input
                type="text"
                required
                value={hangWord}
                onChange={(e) => setHangWord(e.target.value)}
                placeholder="Enter secret word (letters only)..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1C2035] border border-white/10 text-sm"
              />
              <input
                type="text"
                value={hangHint}
                onChange={(e) => setHangHint(e.target.value)}
                placeholder="Optional clue..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1C2035] border border-white/10 text-sm"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#F25F70] text-white font-semibold cursor-pointer">
                Set Secret Word
              </button>
            </form>
          ) : (
            <p className="text-sm text-[#9CA3BF]">Waiting for {getName(gameState.players[gameState.setterIndex])} to write a secret word...</p>
          )}
        </div>
      );
    }

    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return (
      <div className="max-w-lg mx-auto space-y-5 text-center">
        <div className="text-xs text-[#9CA3BF]">
          Wrong guesses: <strong className="text-[#F25F70]">{gameState.wrongCount}/{gameState.maxWrong}</strong>
          {gameState.hint && <> • Clue: <strong className="text-[#F5B749]">{gameState.hint}</strong></>}
        </div>
        <div className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.25em] py-4 bg-[#131624] rounded-2xl border border-white/10">
          {gameState.status === 'won' || gameState.status === 'lost' ? gameState.secretWord : gameState.maskedWord}
        </div>
        {!isSetter && gameState.status === 'playing' && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {alphabet.map((l) => {
              const used = gameState.guessedLetters.includes(l);
              return (
                <button
                  key={l}
                  type="button"
                  disabled={used}
                  onClick={() => onAction({ type: 'guess-letter', letter: l })}
                  className={`w-9 h-10 rounded-lg font-bold text-sm transition cursor-pointer ${
                    used ? 'bg-white/5 text-white/25' : 'bg-[#252A44] hover:bg-[#F25F70] text-white'
                  }`}
                >
                  {l}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 20. CRAZY EIGHTS
  if (gameId === 'crazy-eights') {
    const top = gameState.discard[gameState.discard.length - 1];
    const suitInfo = SUIT_SYMBOLS[gameState.activeSuit] || SUIT_SYMBOLS.hearts;
    const myHand: any[] = gameState.myHand || [];

    return (
      <div className="max-w-xl mx-auto space-y-5 text-center">
        <div className="flex justify-center items-center gap-6">
          <button
            type="button"
            onClick={() => onAction({ type: 'draw' })}
            className="w-24 h-36 rounded-2xl bg-[#252A44] border-2 border-dashed border-white/25 hover:border-[#F5B749] flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="text-xs text-[#9CA3BF]">Draw</span>
            <span className="text-lg font-bold mt-1">{gameState.deckCount}</span>
          </button>

          <div className="w-24 h-36 rounded-2xl bg-[#131624] border-2 border-[#F5B749] flex flex-col items-center justify-center shadow-lg">
            <span className="text-2xl font-bold" style={{ color: SUIT_SYMBOLS[top.suit].color }}>
              {top.rank}
            </span>
            <span className="text-3xl" style={{ color: SUIT_SYMBOLS[top.suit].color }}>
              {SUIT_SYMBOLS[top.suit].sym}
            </span>
            <span className="text-[10px] text-[#9CA3BF] mt-1">
              Suit: <strong style={{ color: suitInfo.color }}>{suitInfo.sym}</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-[#9CA3BF]">
          <span>Wild 8 Suit:</span>
          {(['hearts', 'diamonds', 'clubs', 'spades'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setChosenSuit(s)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                chosenSuit === s ? 'bg-white/15 border-[#F5B749]' : 'border-white/10'
              }`}
              style={{ color: SUIT_SYMBOLS[s].color }}
            >
              {SUIT_SYMBOLS[s].sym}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap justify-center gap-2 pt-2">
          {myHand.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onAction({ type: 'play', cardId: card.id, chosenSuit })}
              className="w-16 h-24 rounded-xl bg-[#131624] border border-white/15 hover:-translate-y-1.5 hover:border-[#F25F70] flex flex-col items-center justify-center transition cursor-pointer"
            >
              <span className="text-lg font-bold" style={{ color: SUIT_SYMBOLS[card.suit].color }}>
                {card.rank}
              </span>
              <span className="text-xl" style={{ color: SUIT_SYMBOLS[card.suit].color }}>
                {SUIT_SYMBOLS[card.suit].sym}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 21. MEMORY MATCH
  if (gameId === 'memory-match') {
    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex justify-center gap-6 text-sm font-semibold">
          <span className="text-[#F25F70]">P1 Pairs: {gameState.scores[0]}</span>
          <span className="text-[#F5B749]">P2 Pairs: {gameState.scores[1]}</span>
        </div>
        <div className="grid grid-cols-5 gap-2.5">
          {gameState.cards.map((card: any) => {
            const revealed = card.matchedBy !== null || gameState.flipped.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onAction({ cardIndex: card.id })}
                className={`aspect-square rounded-xl text-2xl flex items-center justify-center border transition cursor-pointer ${
                  card.matchedBy !== null
                    ? 'bg-[#4FD1A5]/20 border-[#4FD1A5]/50'
                    : revealed
                    ? 'bg-[#252A44] border-[#F5B749]'
                    : 'bg-[#131624] border-white/10 hover:border-white/30'
                }`}
              >
                {revealed ? card.icon : '✦'}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 22. CO-OP PHOTO PUZZLE (4x4)
  if (gameId === 'coop-jigsaw') {
    const theme = PUZZLE_THEMES[gameState.themeIndex] || PUZZLE_THEMES[0];
    return (
      <div className="max-w-md mx-auto space-y-4 text-center">
        <div className="flex flex-wrap justify-center gap-2">
          {PUZZLE_THEMES.map((t, idx) => (
            <button
              key={t.name}
              type="button"
              onClick={() => onAction({ type: 'theme', themeIndex: idx })}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                gameState.themeIndex === idx ? 'bg-[#F5B749] text-[#131624]' : 'bg-[#131624] text-[#9CA3BF]'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="text-xs text-[#9CA3BF]">
          Tap any two tiles to swap them together! Moves: <strong>{gameState.moves}</strong>
          {gameState.solved && <span className="text-[#4FD1A5] font-bold ml-2">🎉 Puzzle Solved!</span>}
        </div>
        <div className="grid grid-cols-4 gap-1.5 max-w-[320px] mx-auto bg-[#131624] p-2 rounded-2xl border border-white/10">
          {gameState.tiles.map((tileVal: number, posIdx: number) => {
            const origR = Math.floor(tileVal / 4);
            const origC = tileVal % 4;
            const correct = tileVal === posIdx;
            const isSel = selectedTile === posIdx;
            return (
              <button
                key={posIdx}
                type="button"
                onClick={() => {
                  if (selectedTile === null) {
                    setSelectedTile(posIdx);
                  } else if (selectedTile === posIdx) {
                    setSelectedTile(null);
                  } else {
                    onAction({ type: 'swap', a: selectedTile, b: posIdx });
                    setSelectedTile(null);
                  }
                }}
                className={`aspect-square rounded-lg flex flex-col items-center justify-center font-bold text-sm transition cursor-pointer border-2 ${
                  isSel ? 'border-[#F5B749] scale-95' : correct ? 'border-[#4FD1A5]/60' : 'border-transparent'
                }`}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${theme.stops[0]}, ${theme.stops[1]}, ${theme.stops[2]}, ${theme.stops[3]})`,
                  backgroundSize: '400% 400%',
                  backgroundPosition: `${(origC / 3) * 100}% ${(origR / 3) * 100}%`,
                }}
              >
                <span className="bg-black/45 px-1.5 py-0.5 rounded text-[11px] text-white">{tileVal + 1}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}
