import React, { Suspense, lazy, useState } from 'react';
import { Chess } from 'chess.js';
import { Dices } from 'lucide-react';
import { playTone } from '../../lib/api';

const ThreeBoard3D = lazy(() => import('./ThreeBoard3D'));

interface GameProps {
  gameState: any;
  userId: number;
  use3D: boolean;
  onAction: (action: any) => void;
}

const CHESS_UNICODE: Record<string, string> = {
  wp: '♙', wr: '♖', wn: '♘', wb: '♗', wq: '♕', wk: '♔',
  bp: '♟', br: '♜', bn: '♞', bb: '♝', bq: '♛', bk: '♚',
};

// Ring drawn around the most recent move so it's easy to see what changed.
const LAST_MOVE_RING = 'ring-2 ring-[#F25F70] ring-offset-1 ring-offset-transparent';

export function BoardGamesView({ gameState, userId, use3D, onAction }: GameProps) {
  const [selected, setSelected] = useState<any>(null);
  const gameId = gameState.gameId;
  const last = gameState.lastMove || {};
  const isLastRC = (r: number, c: number) => last.r === r && last.c === c;

  // 1. TIC-TAC-TOE
  if (gameId === 'tic-tac-toe') {
    if (use3D) {
      return (
        <Suspense fallback={<div className="h-[360px] flex items-center justify-center text-sm text-[#9CA3BF]">Loading 3D board...</div>}>
          <ThreeBoard3D
            gameId="tic-tac-toe"
            gameState={gameState}
            selected={null}
            onCellClick={(idx) => {
              playTone(540, 0.06);
              onAction({ index: idx });
            }}
          />
        </Suspense>
      );
    }
    return (
      <div className="grid grid-cols-3 gap-3 max-w-[320px] mx-auto">
        {gameState.board.map((cell: string | null, idx: number) => {
          const isWin = gameState.winLine?.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              aria-label={`Cell ${idx + 1}: ${cell || 'empty'}`}
              onClick={() => {
                playTone(540, 0.06);
                onAction({ index: idx });
              }}
              className={`aspect-square rounded-2xl text-4xl font-bold flex items-center justify-center border transition cursor-pointer ${last.index === idx ? LAST_MOVE_RING : ''} ${
                isWin
                  ? 'bg-[#4FD1A5]/25 border-[#4FD1A5]'
                  : 'bg-[#131624] border-white/10 hover:border-white/25'
              } ${cell === 'X' ? 'text-[#F25F70]' : 'text-[#F5B749]'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>
    );
  }

  // 2. CHECKERS
  if (gameId === 'checkers') {
    const handleSquare = ({ r, c }: { r: number; c: number }) => {
      const piece = gameState.board[r][c];
      if (selected) {
        if (selected.r === r && selected.c === c) {
          setSelected(null);
          return;
        }
        if (!piece) {
          playTone(460, 0.07);
          onAction({ fromR: selected.r, fromC: selected.c, toR: r, toC: c });
          setSelected(null);
          return;
        }
      }
      if (piece) setSelected({ r, c });
    };

    if (use3D) {
      return (
        <Suspense fallback={<div className="h-[380px] flex items-center justify-center text-sm text-[#9CA3BF]">Loading 3D Checkers...</div>}>
          <ThreeBoard3D gameId="checkers" gameState={gameState} selected={selected} onCellClick={handleSquare} />
        </Suspense>
      );
    }

    return (
      <div className="grid grid-cols-8 max-w-[420px] mx-auto rounded-xl overflow-hidden border border-white/15">
        {gameState.board.map((row: any[], r: number) =>
          row.map((piece: any, c: number) => {
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.r === r && selected?.c === c;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleSquare({ r, c })}
                className={`aspect-square flex items-center justify-center cursor-pointer ${
                  isSel ? 'bg-[#F5B749]/40' : dark ? 'bg-[#252A44]' : 'bg-[#DDD6C8]'
                }`}
              >
                {piece && (
                  <div
                    className={`w-3/4 h-3/4 rounded-full border-2 flex items-center justify-center text-xs font-bold shadow ${
                      piece.color === 'r'
                        ? 'bg-[#F25F70] border-white/60 text-white'
                        : 'bg-[#4FD1A5] border-[#131624]/50 text-[#131624]'
                    }`}
                  >
                    {piece.king ? '👑' : ''}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    );
  }

  // 3. CHESS
  if (gameId === 'chess') {
    const chess = new Chess(gameState.fen);
    const board = chess.board();
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    const handleSquare = (sq: string) => {
      if (selected) {
        if (selected === sq) {
          setSelected(null);
          return;
        }
        playTone(420, 0.06);
        onAction({ from: selected, to: sq, promotion: 'q' });
        setSelected(null);
        return;
      }
      setSelected(sq);
    };

    if (use3D) {
      return (
        <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-sm text-[#9CA3BF]">Loading 3D Chess...</div>}>
          <ThreeBoard3D gameId="chess" gameState={gameState} selected={selected} onCellClick={handleSquare} />
        </Suspense>
      );
    }

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-8 max-w-[440px] mx-auto rounded-xl overflow-hidden border border-white/15">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const sq = `${files[c]}${8 - r}`;
              const dark = (r + c) % 2 === 1;
              const isSel = selected === sq;
              const wasMoved = last.from === sq || last.to === sq;
              return (
                <button
                  key={sq}
                  type="button"
                  aria-label={`${sq}${piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
                  onClick={() => handleSquare(sq)}
                  className={`aspect-square flex items-center justify-center text-2xl sm:text-3xl select-none cursor-pointer ${
                    isSel ? 'bg-[#F5B749]/60' : wasMoved ? 'bg-[#F25F70]/45' : dark ? 'bg-[#363E63]' : 'bg-[#EAE4D8]'
                  } ${piece?.color === 'w' ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]' : 'text-[#131624]'}`}
                >
                  {piece ? CHESS_UNICODE[`${piece.color}${piece.type}`] : ''}
                </button>
              );
            })
          )}
        </div>
        {gameState.status === 'check' && (
          <div className="text-center text-sm font-semibold text-[#F25F70]">Check!</div>
        )}
      </div>
    );
  }

  // 4. CONNECT 4
  if (gameId === 'connect-4') {
    return (
      <div className="max-w-[420px] mx-auto bg-[#252A44] p-3 rounded-2xl border border-white/10">
        <div className="grid grid-cols-7 gap-2 mb-2">
          {Array.from({ length: 7 }).map((_, col) => (
            <button
              key={col}
              type="button"
              aria-label={`Drop disc in column ${col + 1}`}
              onClick={() => {
                playTone(480, 0.06);
                onAction({ col });
              }}
              className="py-1.5 rounded-lg bg-white/8 hover:bg-[#F25F70] text-xs font-bold transition cursor-pointer"
            >
              ↓
            </button>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {gameState.board.map((row: (string | null)[], r: number) =>
            row.map((cell, c) => {
              const lastDisc = last.col === c && cell && (r === 0 || gameState.board[r - 1][c] === null);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  aria-label={`Row ${r + 1}, column ${c + 1}: ${cell === 'R' ? 'red heart' : cell === 'Y' ? 'yellow star' : 'empty'}`}
                  onClick={() => onAction({ col: c })}
                  className={`aspect-square rounded-full border border-white/10 transition cursor-pointer flex items-center justify-center text-[#131624]/55 text-sm font-bold ${
                    cell === 'R' ? 'bg-[#F25F70]' : cell === 'Y' ? 'bg-[#F5B749]' : 'bg-[#131624]'
                  } ${lastDisc ? LAST_MOVE_RING : ''}`}
                >
                  {/* Shapes as well as colors, for colorblind players */}
                  {cell === 'R' ? '♥' : cell === 'Y' ? '★' : ''}
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // 5. BATTLESHIP / SEA BATTLE
  if (gameId === 'battleship') {
    return (
      <div className="space-y-4">
        <div className="text-center text-sm text-[#F5B749]">{gameState.lastMessage}</div>
        <div className="grid sm:grid-cols-2 gap-6 max-w-2xl mx-auto">
          <div>
            <div className="text-xs font-semibold text-[#9CA3BF] mb-2 text-center">Enemy Waters (Click to Fire)</div>
            <div className="grid grid-cols-8 gap-1 bg-[#131624] p-2 rounded-xl border border-white/10">
              {(gameState.myShots || Array.from({ length: 8 }, () => Array(8).fill(null))).map((row: any[], r: number) =>
                row.map((shot: string | null, c: number) => (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => {
                      playTone(300, 0.08, 'sawtooth');
                      onAction({ r, c });
                    }}
                    className={`aspect-square rounded text-xs font-bold flex items-center justify-center cursor-pointer ${
                      shot === 'hit'
                        ? 'bg-[#F25F70] text-white'
                        : shot === 'miss'
                        ? 'bg-white/15 text-[#9CA3BF]'
                        : 'bg-[#1C2035] hover:bg-[#60A5FA]/30'
                    }`}
                  >
                    {shot === 'hit' ? '💥' : shot === 'miss' ? '•' : ''}
                  </button>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#9CA3BF] mb-2 text-center">Your Fleet</div>
            <div className="grid grid-cols-8 gap-1 bg-[#131624] p-2 rounded-xl border border-white/10">
              {(gameState.myFleet || Array.from({ length: 8 }, () => Array(8).fill(0))).map((row: number[], r: number) =>
                row.map((ship: number, c: number) => {
                  const enemyShot = gameState.enemyShotsOnMe?.[r]?.[c];
                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`aspect-square rounded text-xs flex items-center justify-center ${
                        enemyShot === 'hit'
                          ? 'bg-[#F25F70]'
                          : ship > 0
                          ? 'bg-[#4FD1A5]/60'
                          : enemyShot === 'miss'
                          ? 'bg-white/10'
                          : 'bg-[#1C2035]'
                      }`}
                    >
                      {enemyShot === 'hit' ? '🔥' : ''}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 6. LUDO
  if (gameId === 'ludo') {
    const colors = ['#F25F70', '#4FD1A5', '#F5B749', '#60A5FA'];
    const myTokens: number[] = gameState.tokens?.[userId] || [-1, -1, -1, -1];
    return (
      <div className="max-w-lg mx-auto space-y-5">
        <div className="text-center text-sm text-[#F5B749]">{gameState.lastMessage}</div>
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              playTone(620, 0.08);
              onAction({ type: 'roll' });
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F5B749] text-[#131624] font-bold hover:opacity-90 cursor-pointer"
          >
            <Dices className="w-5 h-5" />
            {gameState.dice ? `Rolled: ${gameState.dice} — Roll Dice` : 'Roll Dice'}
          </button>
        </div>

        <div className="space-y-3">
          {gameState.players.map((pid: number, pIdx: number) => {
            const toks: number[] = gameState.tokens?.[pid] || [];
            const isMe = pid === userId;
            return (
              <div key={pid} className="bg-[#131624] border border-white/10 rounded-xl p-3.5">
                <div className="text-xs font-semibold mb-2 flex items-center justify-between">
                  <span style={{ color: colors[pIdx] }}>
                    Player {pIdx + 1} {isMe ? '(You)' : ''}
                  </span>
                  <span className="text-[#9CA3BF]">{toks.filter((t) => t === 32).length}/4 Home</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {toks.map((pos, tIdx) => (
                    <button
                      key={tIdx}
                      type="button"
                      disabled={!isMe || gameState.mustRoll}
                      onClick={() => onAction({ type: 'move', tokenIndex: tIdx })}
                      className="p-2.5 rounded-xl border border-white/10 bg-[#1C2035] hover:border-[#F5B749] disabled:opacity-60 text-center cursor-pointer"
                    >
                      <div className="text-xs font-bold" style={{ color: colors[pIdx] }}>
                        Token {tIdx + 1}
                      </div>
                      <div className="text-[11px] text-[#9CA3BF] mt-0.5">
                        {pos === -1 ? 'Base' : pos === 32 ? '🏠 Home' : `${pos}/32`}
                      </div>
                      <div className="w-full h-1.5 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pos < 0 ? 0 : (pos / 32) * 100}%`, backgroundColor: colors[pIdx] }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {myTokens.length === 0 && <div className="text-center text-xs text-[#9CA3BF]">Spectating Ludo match</div>}
      </div>
    );
  }

  // 7. REVERSI
  if (gameId === 'reversi') {
    return (
      <div className="grid grid-cols-8 gap-1 max-w-[400px] mx-auto bg-[#1B4332] p-2 rounded-2xl border border-white/15">
        {gameState.board.map((row: (string | null)[], r: number) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              aria-label={`Row ${r + 1}, column ${c + 1}: ${cell === 'B' ? 'black' : cell === 'W' ? 'white' : 'empty'}`}
              onClick={() => {
                playTone(500, 0.05);
                onAction({ r, c });
              }}
              className={`aspect-square rounded-md bg-[#2D6A4F] hover:bg-[#40916C] flex items-center justify-center cursor-pointer ${isLastRC(r, c) ? LAST_MOVE_RING : ''}`}
            >
              {cell && (
                <div
                  className={`w-4/5 h-4/5 rounded-full shadow ${
                    cell === 'B' ? 'bg-[#131624] border border-white/20' : 'bg-[#F5F3EE]'
                  }`}
                />
              )}
            </button>
          ))
        )}
      </div>
    );
  }

  // 8. DOTS & BOXES
  if (gameId === 'dots-and-boxes') {
    const size = gameState.size;
    return (
      <div className="max-w-[360px] mx-auto space-y-4">
        <div className="flex justify-center gap-6 text-sm font-semibold">
          <span className="text-[#F25F70]">P1 Boxes: {gameState.scores[0]}</span>
          <span className="text-[#F5B749]">P2 Boxes: {gameState.scores[1]}</span>
        </div>
        <div className="bg-[#131624] p-4 rounded-2xl border border-white/10 flex flex-col items-center">
          {Array.from({ length: size * 2 + 1 }).map((_, rowIdx) => {
            const isDotRow = rowIdx % 2 === 0;
            const r = Math.floor(rowIdx / 2);
            return (
              <div key={rowIdx} className="flex items-center">
                {Array.from({ length: size * 2 + 1 }).map((__, colIdx) => {
                  const isDotCol = colIdx % 2 === 0;
                  const c = Math.floor(colIdx / 2);
                  if (isDotRow && isDotCol) {
                    return <div key={colIdx} className="w-3 h-3 rounded-full bg-[#F5F3EE]" />;
                  }
                  if (isDotRow && !isDotCol) {
                    const owner = gameState.hLines[r][c];
                    return (
                      <button
                        key={colIdx}
                        type="button"
                        onClick={() => onAction({ kind: 'h', r, c })}
                        className={`w-12 h-3 rounded-full mx-0.5 transition cursor-pointer ${
                          owner === 0
                            ? 'bg-[#F25F70]'
                            : owner === 1
                            ? 'bg-[#F5B749]'
                            : 'bg-white/10 hover:bg-white/30'
                        }`}
                      />
                    );
                  }
                  if (!isDotRow && isDotCol) {
                    const owner = gameState.vLines[r][c];
                    return (
                      <button
                        key={colIdx}
                        type="button"
                        onClick={() => onAction({ kind: 'v', r, c })}
                        className={`w-3 h-12 rounded-full my-0.5 transition cursor-pointer ${
                          owner === 0
                            ? 'bg-[#F25F70]'
                            : owner === 1
                            ? 'bg-[#F5B749]'
                            : 'bg-white/10 hover:bg-white/30'
                        }`}
                      />
                    );
                  }
                  const boxOwner = gameState.boxes[r][c];
                  return (
                    <div
                      key={colIdx}
                      className={`w-12 h-12 rounded-lg m-0.5 flex items-center justify-center text-xs font-bold ${
                        boxOwner === 0
                          ? 'bg-[#F25F70]/35 text-[#F25F70]'
                          : boxOwner === 1
                          ? 'bg-[#F5B749]/35 text-[#F5B749]'
                          : 'bg-transparent'
                      }`}
                    >
                      {boxOwner === 0 ? 'P1' : boxOwner === 1 ? 'P2' : ''}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 9. GOMOKU (5-in-a-Row)
  if (gameId === 'gomoku') {
    return (
      <div className="max-w-[440px] mx-auto bg-[#D8B98B] p-2 rounded-xl border border-white/15">
        <div className="grid grid-cols-13 gap-0.5">
          {gameState.board.map((row: (string | null)[], r: number) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                aria-label={`Row ${r + 1}, column ${c + 1}: ${cell === 'B' ? 'black' : cell === 'W' ? 'white' : 'empty'}`}
                onClick={() => {
                  playTone(580, 0.04);
                  onAction({ r, c });
                }}
                className={`aspect-square bg-[#C9A673] hover:bg-[#B8925C] flex items-center justify-center cursor-pointer ${isLastRC(r, c) ? LAST_MOVE_RING : ''}`}
              >
                {cell && (
                  <div
                    className={`w-4/5 h-4/5 rounded-full shadow ${
                      cell === 'B' ? 'bg-[#131624]' : 'bg-[#F5F3EE]'
                    }`}
                  />
                )}
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  // 10. MANCALA
  if (gameId === 'mancala') {
    const pits: number[] = gameState.pits;
    return (
      <div className="max-w-xl mx-auto space-y-3">
        <div className="text-center text-sm text-[#F5B749]">{gameState.lastMessage}</div>
        <div className="bg-[#252A44] p-4 rounded-2xl border border-white/10 grid grid-cols-[64px_1fr_64px] gap-3 items-center">
          {/* P2 Store (index 13) */}
          <div className="h-32 rounded-2xl bg-[#131624] border border-[#F5B749]/40 flex flex-col items-center justify-center">
            <span className="text-[10px] text-[#9CA3BF]">P2</span>
            <span className="text-2xl font-bold text-[#F5B749]">{pits[13]}</span>
          </div>

          <div className="space-y-3">
            {/* Top row P2 pits (12 down to 7) */}
            <div className="grid grid-cols-6 gap-2">
              {[12, 11, 10, 9, 8, 7].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onAction({ pit: idx })}
                  className="aspect-square rounded-full bg-[#131624] border border-[#F5B749]/30 hover:border-[#F5B749] font-bold text-sm text-[#F5B749] cursor-pointer"
                >
                  {pits[idx]}
                </button>
              ))}
            </div>
            {/* Bottom row P1 pits (0 to 5) */}
            <div className="grid grid-cols-6 gap-2">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onAction({ pit: idx })}
                  className="aspect-square rounded-full bg-[#131624] border border-[#F25F70]/30 hover:border-[#F25F70] font-bold text-sm text-[#F25F70] cursor-pointer"
                >
                  {pits[idx]}
                </button>
              ))}
            </div>
          </div>

          {/* P1 Store (index 6) */}
          <div className="h-32 rounded-2xl bg-[#131624] border border-[#F25F70]/40 flex flex-col items-center justify-center">
            <span className="text-[10px] text-[#9CA3BF]">P1</span>
            <span className="text-2xl font-bold text-[#F25F70]">{pits[6]}</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
