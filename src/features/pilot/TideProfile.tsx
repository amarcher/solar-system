import { useEffect, useRef, type PointerEvent } from 'react';
import type { ResonanceClock } from './alignment';
import { beats, cycleSeconds, displayEccentricity, laplace, meanEccentricity, relativeGradient, tideDrop, type ResonantMoon } from './resonance';

const y = (e: number, phase: number) => 7 + 98 * (1 - relativeGradient(e, phase));
function curve(e: number) {
  return Array.from({length: 101}, (_, i) => (i ? 'L' : 'M') + (42 + 2.6 * i) + ' ' + y(e, i / 100)).join('');
}

function fraction(id: ResonantMoon, time: number, rightEdge: boolean) {
  const laps = (laplace(id, time) - beats[id].peri) / (2 * Math.PI);
  const part = laps - Math.floor(laps);
  // The two ends mark successive periapses. Keep a held endpoint on
  // its chosen side so the next drag continues within the same lap.
  return rightEdge && part < 1e-9 ? 1 : part;
}

export function TideProfile({id, clock, circular}: {id: ResonantMoon; clock: ResonanceClock; circular: boolean}) {
  const mean = meanEccentricity[id];
  const shown = circular ? 0 : displayEccentricity(id);
  const plot = useRef<SVGSVGElement>(null);
  const cursor = useRef<SVGGElement>(null);
  const drag = useRef<{pointer: number; start: number} | null>(null);
  const rightEdge = useRef(false);
  const period = cycleSeconds / beats[id].turns;
  function seek(start: number, part: number) {
    rightEdge.current = part === 1;
    clock.scrubPortrait(start + part * period);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const touch = drag.current;
    if (!touch || event.pointerId !== touch.pointer) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 310 / rect.width - 42;
    seek(touch.start, x < 5 ? 0 : x > 255 ? 1 : Math.abs(x - 130) < 5 ? .5 : x / 260);
  }
  function release(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    clock.endScrub();
  }
  useEffect(() => {
    let frame: number;
    let last = -1;
    const draw = () => {
      const part = fraction(id, clock.current, rightEdge.current);
      if (part !== last) {
        if (part !== 1) rightEdge.current = false;
        cursor.current?.setAttribute('transform', 'translate(' + 260 * part + ' 0)');
        cursor.current?.querySelector('circle')?.setAttribute('cy', String(y(shown, part)));
        plot.current?.setAttribute('aria-valuenow', String(Math.round(100 * part)));
        plot.current?.setAttribute('aria-valuetext', Math.round(100 * part) + '% of orbit, ' +
          Math.round(100 * relativeGradient(shown, part)) + '% of peak illustrated tide');
        last = part;
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      if (drag.current) clock.endScrub();
      drag.current = null;
    };
  }, [clock, id, shown]);
  return (
    <small className="pilot-note">
      Jupiter’s tidal pull over one lap · % of each peak
      <svg viewBox="0 0 310 74" width="100%" ref={plot} role="slider" tabIndex={0}
        className="tide-profile"
        aria-label="Position in this moon’s orbit"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary || drag.current || clock.scrubbing) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {pointer: event.pointerId, start: clock.portraitTime - period * fraction(id, clock.current, rightEdge.current)};
          move(event);
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={event => {
          const step = event.shiftKey ? .1 : .01;
          const part = fraction(id, clock.current, rightEdge.current);
          let next;
          switch (event.key) {
            case 'ArrowLeft': case 'ArrowDown': next = Math.max(0, part - step); break;
            case 'ArrowRight': case 'ArrowUp': next = Math.min(1, part + step); break;
            case 'Home': next = 0; break;
            case 'End': next = 1; break;
            default: return;
          }
          event.stopPropagation();
          event.preventDefault();
          if (clock.scrubbing) return;
          seek(clock.portraitTime - period * part, next);
          clock.endScrub();
        }}>
        <title>Drag to move all three moons through this lap</title>
        <path d="M42 7h260M42 56h260" stroke="#ffffff38" />
        <g fill="currentColor" fontSize="11">
          <text y="11">100%</text><text y="59">50%</text>
          <text x="42" y="71">Near</text><text x="172" y="71" textAnchor="middle">Far</text>
          <text x="302" y="71" textAnchor="end">Near</text>
        </g>
        <path d={curve(shown)} fill="none" stroke="#ffcf86" strokeWidth="2" />
        <path d={curve(mean)} fill="none" stroke="#95ecff" strokeWidth="2" />
        <g ref={cursor}>
          <line x1="42" x2="42" y1="1" y2="56" stroke="white" />
          <circle cx="42" r="4" fill="#ffcf86" stroke="#172335" />
        </g>
      </svg>
      <span style={{color:'#ffcf86'}}>Illustration ↓ {tideDrop(shown)}</span> ·{' '}
      <a style={{color:'#95ecff'}} href="https://ssd.jpl.nasa.gov/sats/elem/" target="_blank" rel="noreferrer">
        JPL mean orbit ↓ {tideDrop(mean)}
      </a>
    </small>
  );
}
