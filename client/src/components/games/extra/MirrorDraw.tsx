import { useState } from 'react';
import type { ExtraGameProps } from '../GameRenderer';
import { CANVAS_W, ColorPicker, DrawingCanvas, card, primaryBtn, secondaryBtn, type Stroke } from './shared';

export default function MirrorDraw({ gameState, userId, onAction }: ExtraGameProps) {
  const [color, setColor] = useState('#F5F3EE');
  const half = CANVAS_W / 2;
  const iAmLeft = gameState.leftPlayer === userId;
  const region = iAmLeft ? { minX: 0, maxX: half } : { minX: half, maxX: CANVAS_W };
  const allStrokes: Stroke[] = Object.values(gameState.strokes as Record<string, Stroke[]>).flat();
  const done = Boolean(gameState.done?.[userId]);
  const myRating = gameState.ratings?.[userId];

  return (
    <div className="max-w-xl mx-auto space-y-3">
      <div className="text-center">
        <div className="text-xs text-[#9CA3BF]">Round {gameState.round} · draw together:</div>
        <div className="text-2xl font-display font-bold capitalize">{gameState.prompt}</div>
        {!gameState.revealed && (
          <div className="text-xs text-[#9CA3BF]">
            You draw the <strong>{iAmLeft ? 'left' : 'right'}</strong> half. Your partner’s half stays hidden until you’re both done.
          </div>
        )}
      </div>

      <DrawingCanvas
        strokes={allStrokes}
        editable={!gameState.revealed && !done}
        region={gameState.revealed ? undefined : region}
        guideX={half}
        color={color}
        onStroke={(stroke) => onAction({ type: 'stroke', stroke })}
        label={gameState.revealed ? `Finished ${gameState.prompt} drawing` : `Your half of the ${gameState.prompt}`}
      />

      {!gameState.revealed ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <ColorPicker value={color} onChange={setColor} />
          <button type="button" disabled={done} onClick={() => onAction({ type: 'clear' })} className={secondaryBtn}>
            Clear my half
          </button>
          <button type="button" disabled={done} onClick={() => onAction({ type: 'done' })} className={primaryBtn}>
            {done ? 'Waiting for partner…' : 'Done'}
          </button>
        </div>
      ) : (
        <div className={`${card} text-center space-y-2`}>
          <div className="text-sm font-semibold">How well do the halves match?</div>
          <div className="flex justify-center gap-1" role="radiogroup" aria-label="Rate the drawing">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={myRating === n}
                aria-label={`${n} stars`}
                onClick={() => onAction({ type: 'rate', stars: n })}
                className={`text-2xl cursor-pointer ${myRating && n <= myRating ? '' : 'opacity-30'}`}
              >
                ⭐
              </button>
            ))}
          </div>
          {gameState.ratingHistory.length > 0 && <div className="text-xs text-[#9CA3BF]">Past ratings: {gameState.ratingHistory.join(' · ')}</div>}
          <button type="button" onClick={() => onAction({ type: 'next-round' })} className={secondaryBtn}>
            Next picture (swap sides)
          </button>
        </div>
      )}
    </div>
  );
}
