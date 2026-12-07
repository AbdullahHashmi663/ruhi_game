import { useState } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { ColorPicker, DrawingCanvas, card, nameOf, primaryBtn, secondaryBtn, type Stroke } from './shared';

export default function SketchTelephone({ gameState, userId, members, onAction }: ExtraGameProps) {
  const [color, setColor] = useState('#F5F3EE');
  const [guess, setGuess] = useState('');

  if (gameState.finished) {
    return (
      <div className="space-y-4">
        <h3 className="text-center font-display text-xl font-bold">How far did it drift? 😂</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {gameState.chains.map((chain: any, ci: number) => (
            <div key={ci} className={`${card} space-y-2`}>
              {chain.entries.map((e: any, i: number) =>
                e.kind === 'drawing' ? (
                  <div key={i}>
                    <div className="text-[11px] text-[#9CA3BF]">{nameOf(members, e.by, userId)} drew:</div>
                    <DrawingCanvas strokes={e.strokes} editable={false} label={`Drawing by ${nameOf(members, e.by, userId)}`} />
                  </div>
                ) : (
                  <div key={i} className="text-sm">
                    <span className="text-[11px] text-[#9CA3BF]">{e.kind === 'word' ? 'Started with' : `${nameOf(members, e.by, userId)} guessed`}: </span>
                    <strong className="capitalize">{e.text}</strong>
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const task = gameState.myTask;
  if (!task) return <p className="text-center text-sm text-[#9CA3BF]">Spectating. The chains appear at the end!</p>;

  return (
    <div className="max-w-xl mx-auto space-y-3">
      <div className="text-center text-xs text-[#9CA3BF]">
        Step {gameState.step + 1} of {gameState.totalSteps}
      </div>
      {gameState.waiting ? (
        <p className="text-center text-sm text-[#4FD1A5]">Sent! Waiting for your partner to finish their step…</p>
      ) : task.kind === 'draw' ? (
        <>
          <div className="text-center">
            <span className="text-xs text-[#9CA3BF]">Draw this: </span>
            <strong className="text-xl capitalize">{task.from.text}</strong>
          </div>
          <DrawingCanvas
            strokes={gameState.myDraft as Stroke[]}
            editable
            color={color}
            onStroke={(stroke) => onAction({ type: 'stroke', stroke })}
            label={`Your drawing of ${task.from.text}`}
          />
          <div className="flex flex-wrap items-center justify-center gap-3">
            <ColorPicker value={color} onChange={setColor} />
            <button type="button" onClick={() => onAction({ type: 'clear' })} className={secondaryBtn}>
              Clear
            </button>
            <button type="button" onClick={() => onAction({ type: 'submit' })} className={primaryBtn}>
              Pass it on
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="text-center text-sm">What is this drawing?</div>
          <DrawingCanvas strokes={task.from.strokes} editable={false} label="Drawing to guess" />
          <form
            className="flex gap-2 justify-center"
            onSubmit={(e) => {
              e.preventDefault();
              if (!guess.trim()) return;
              onAction({ type: 'submit', text: guess.trim() });
              setGuess('');
            }}
          >
            <label htmlFor="tele-guess" className="sr-only">
              Your guess
            </label>
            <input id="tele-guess" value={guess} maxLength={40} onChange={(e) => setGuess(e.target.value)} placeholder="Your guess" className="px-3 py-2 rounded-xl bg-[#131624] border border-white/10 text-sm" />
            <button type="submit" className={primaryBtn}>
              Pass it on
            </button>
          </form>
        </>
      )}
    </div>
  );
}
