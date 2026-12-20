import { useRef } from 'react';
import type { ShadowView, ShadowPerspective } from './shadowView';

export function ShadowGestures({
  view,
  choose,
  menu,
}: {
  view: ShadowView;
  choose: (side: ShadowPerspective | 'tycho') => void;
  menu: () => void;
}) {
  const start = useRef<{ id: number; x: number; y: number; roll: number; moved: boolean }>(undefined);
  return (
    <div
      className="shadow-gestures"
      data-perspective={view.perspective}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, roll: view.roll, moved: false };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const dx = e.clientX - s.x,
          dy = e.clientY - s.y;
        if (Math.hypot(dx, dy) > 6) s.moved = true;
        if (s.moved && view.perspective === 'space') {
          const { clientWidth: w, clientHeight: h } = e.currentTarget;
          view.turn(s.roll + ((h > w * 1.24 ? dx : -dy) * Math.PI) / Math.min(w, h));
        }
      }}
      onLostPointerCapture={(e) => {
        if (start.current?.id === e.pointerId) start.current = undefined;
      }}
      onPointerUp={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        start.current = undefined;
        if (s.moved) return;
        const hit = ([x, y, r]: number[]) => Math.hypot(e.clientX - x, e.clientY - y) <= r;
        if (hit(view.moon)) choose('tycho');
        else if (view.perspective === 'space' && hit(view.earth)) choose('earth');
        else menu();
      }}
    />
  );
}
