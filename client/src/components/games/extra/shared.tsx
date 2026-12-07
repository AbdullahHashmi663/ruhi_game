import { useEffect, useRef, useState } from 'react';
import type { RoomMember } from '../../../types';

export interface Stroke {
  color: string;
  width: number;
  points: [number, number][];
}

export const CANVAS_W = 480;
export const CANVAS_H = 320;
export const BRUSH_COLORS = ['#F5F3EE', '#F25F70', '#F5B749', '#4FD1A5', '#60A5FA', '#A78BFA'];

export function nameOf(members: RoomMember[], id: number | null | undefined, me: number) {
  if (id === me) return 'You';
  return members.find((m) => m.id === id)?.display_name || 'Partner';
}

export function partnerOf(gameState: any, me: number): number | undefined {
  return gameState.players?.find((p: number) => p !== me);
}

export const card = 'bg-[#131624] border border-white/10 rounded-2xl p-4';
export const primaryBtn = 'px-4 py-2 rounded-xl bg-[#F25F70] text-white text-sm font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
export const secondaryBtn = 'px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold cursor-pointer disabled:opacity-40';

/**
 * Shared drawing surface in fixed logical coordinates (CANVAS_W x CANVAS_H), scaled to fit the screen.
 * `region` limits where the local player may draw (Mirror Draw halves).
 */
export function DrawingCanvas({
  strokes,
  editable,
  onStroke,
  color = '#F5F3EE',
  region,
  label,
  guideX,
}: {
  strokes: Stroke[];
  editable: boolean;
  onStroke?: (s: Stroke) => void;
  color?: string;
  region?: { minX: number; maxX: number };
  label: string;
  guideX?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef<[number, number][] | null>(null);
  const [, force] = useState(0);

  const paint = (extra?: Stroke) => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#131624';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    if (region) {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(region.minX, 0, region.maxX - region.minX, CANVAS_H);
    }
    if (guideX !== undefined) {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(245,183,73,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(guideX, 0);
      ctx.lineTo(guideX, CANVAS_H);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of extra ? [...strokes, extra] : strokes) {
      if (s.points.length < 2) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.points[0][0], s.points[0][1]);
      for (const [x, y] of s.points.slice(1)) ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  useEffect(() => paint(), [strokes, region?.minX, region?.maxX, guideX]); // eslint-disable-line react-hooks/exhaustive-deps

  const pos = (e: React.PointerEvent): [number, number] => {
    const rect = ref.current!.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    if (region) x = Math.min(region.maxX, Math.max(region.minX, x));
    return [Math.round(x), Math.round(y)];
  };

  return (
    <canvas
      ref={ref}
      width={CANVAS_W}
      height={CANVAS_H}
      role="img"
      aria-label={label}
      className={`w-full max-w-[480px] mx-auto block rounded-xl border border-white/10 touch-none ${editable ? 'cursor-crosshair' : ''}`}
      onPointerDown={(e) => {
        if (!editable) return;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        drawing.current = [pos(e)];
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        drawing.current.push(pos(e));
        paint({ color, width: 4, points: drawing.current });
      }}
      onPointerUp={() => {
        const pts = drawing.current;
        drawing.current = null;
        if (pts && pts.length >= 2) onStroke?.({ color, width: 4, points: pts });
        force((n) => n + 1);
      }}
    />
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex gap-1.5" role="radiogroup" aria-label="Brush color">
      {BRUSH_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={`Color ${c}`}
          onClick={() => onChange(c)}
          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${value === c ? 'border-white' : 'border-transparent'}`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}
