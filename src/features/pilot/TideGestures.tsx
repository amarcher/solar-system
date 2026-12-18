import { useEffect, useRef } from 'react';
import { lineupMoons, tideLayout } from './tideLayout';
import { cycleSeconds, type ResonantMoon } from './resonance';
import type { ResonanceClock } from './alignment';
import { skyNames } from './galileanSky';

type Drag = {
  pointer: number;
  x: number;
  y: number;
  time: number;
  active: boolean;
  hint?: HTMLElement;
  timer?: number;
  held?: boolean;
};
export function TideGestures({
  clock,
  focus,
  menu,
  hide,
}: {
  clock: ResonanceClock;
  focus: (id: ResonantMoon) => void;
  menu: () => void;
  hide: () => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  useEffect(() => {
    const root = layer.current!;
    const resize = () => {
      lineupMoons.forEach((id, i) => {
        const { x, y, radius } = tideLayout(root.clientWidth, root.clientHeight, id);
        const el = root.children[i] as HTMLElement;
        Object.assign(el.style, {
          left: x + 'px',
          top: y + 'px',
          width: radius * 2.3 + 'px',
          height: radius * 2.3 + 'px',
        });
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    resize();
    return () => {
      observer.disconnect();
      clearTimeout(drag.current?.timer);
      if (drag.current?.active) clock.endScrub();
    };
  }, [clock]);
  function end(pointer: number) {
    const start = drag.current;
    if (start?.pointer !== pointer) return;
    clearTimeout(start.timer);
    start.hint?.removeAttribute('data-held');
    drag.current = undefined;
    if (start.active) clock.endScrub();
    return !start.active && !start.held;
  }
  return (
    <div
      className="tide-gestures"
      ref={layer}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const start: Drag = {
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          time: clock.portraitTime,
          active: false,
        };
        drag.current = start;
        if (e.pointerType !== 'mouse' && e.target instanceof HTMLButtonElement) {
          start.hint = e.target;
          start.timer = window.setTimeout(() => {
            start.held = true;
            start.hint?.setAttribute('data-held', '');
          }, 430);
        }
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const start = drag.current;
        if (!start || start.pointer !== e.pointerId) return;
        const dx = e.clientX - start.x,
          dy = e.clientY - start.y;
        if (!start.active) {
          if (Math.hypot(dx, dy) < 6) return;
          clearTimeout(start.timer);
          start.hint?.removeAttribute('data-held');
          start.active = true;
          hide();
        }
        clock.scrubPortrait(start.time + (cycleSeconds * dx) / e.currentTarget.clientWidth);
      }}
      onPointerUp={(e) => {
        if (!end(e.pointerId)) return;
        const root = e.currentTarget;
        const moon = lineupMoons.find((_, i) => {
          const box = root.children[i].getBoundingClientRect();
          return (
            Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2) <= box.width / 2
          );
        });
        if (moon) focus(moon);
        else menu();
      }}
      onLostPointerCapture={(e) => end(e.pointerId)}
      onPointerCancel={(e) => end(e.pointerId)}
    >
      {lineupMoons.map((id) => (
        <button
          type="button"
          key={id}
          data-name={skyNames[id]}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={'Follow ' + skyNames[id]}
          onClick={(e) => {
            if (e.detail === 0) focus(id);
          }}
        />
      ))}
    </div>
  );
}
