import { useReducedMotion } from '../../hooks/useReducedMotion';
import { dialRadius, dialWidth, portraitDial, type PortraitDial } from './portraitDial';
import { meanRadius } from './portraitGuide';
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
  dial?: { handle: PortraitDial; radius: number };
  hint?: HTMLElement;
  timer?: number;
  held?: boolean;
};
export function TideGestures({
  clock,
  cinema,
  focus,
  menu,
  hide,
}: {
  clock: ResonanceClock;
  cinema: boolean;
  focus: (id: ResonantMoon) => void;
  menu: () => void;
  hide: () => void;
}) {
  const reduced = useReducedMotion();
  const hit = (root: HTMLElement, x: number, y: number) => {
    if (cinema) return;
    const mix = clock.portraits.sizeMix(reduced);
    for (const id of lineupMoons) {
      const layout = tideLayout(root.clientWidth, root.clientHeight, id);
      const radius = layout.radius * (1 + mix * (meanRadius[id] / meanRadius.ganymede - 1));
      if (Math.abs(Math.hypot(x - layout.x, y - layout.y) / radius - dialRadius) < dialWidth)
        return { id, radius, angle: Math.atan2(layout.y - y, x - layout.x) };
    }
  };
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
    clock.portraits.pointAt();
    layer.current?.style.removeProperty('cursor');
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
        const ring = hit(e.currentTarget, e.clientX, e.clientY);
        if (ring) {
          start.dial = { handle: portraitDial(clock, ring.id, ring.angle), radius: ring.radius };
          clock.portraits.pointAt(ring.id);
          e.currentTarget.style.cursor = 'grabbing';
        }
        drag.current = start;
        if (!ring && e.pointerType !== 'mouse' && e.target instanceof HTMLButtonElement) {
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
        if (!start && e.pointerType === 'mouse') {
          const ring = hit(e.currentTarget, e.clientX, e.clientY);
          clock.portraits.pointAt(ring?.id);
          e.currentTarget.style.cursor = ring ? 'grab' : '';
        }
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
        if (start.dial) {
          const root = e.currentTarget;
          const { x, y } = tideLayout(root.clientWidth, root.clientHeight, start.dial.handle.id);
          const radius = start.dial.radius;
          start.dial.handle.move((e.clientX - x) / radius, (y - e.clientY) / radius);
          return;
        }
        clock.scrubPortrait(start.time + (cycleSeconds * dx) / e.currentTarget.clientWidth);
      }}
      onPointerLeave={() => {
        if (!drag.current) clock.portraits.pointAt();
      }}
      onPointerUp={(e) => {
        const dial = drag.current?.dial;
        if (!end(e.pointerId)) return;
        if (dial) return dial.handle.tap();
        const root = e.currentTarget;
        const moon = lineupMoons.find((_, i) => {
          const box = root.children[i].getBoundingClientRect();
          return (
            Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2) <=
            box.width / 2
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
