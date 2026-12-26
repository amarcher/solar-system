import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react';
import type { ResonanceClock } from './alignment';
import { relativeTide } from './moonReading';
import { flexBand, flexPeak, holdFlex, type FlexLeg } from './flexMap';
import { phaseAt } from './orbitDrag';
import { beats, conjunctionStrength, type ResonantMoon } from './resonance';
import { gradientArc, gradientRadius, gradientWidth, insetMoons as moons, insetRadius as radius, insetSize as size, insetPairs as pairs, insetDistance as distance } from './orbitInset';
import './IoOrbitGuide.css';

const tau = Math.PI * 2;
const names = { io: 'Io', europa: 'Europa', ganymede: 'Ganymede' };

export function IoOrbitGuide({
  clock,
  surface,
  interior,
  focus,
  source,
  compare,
  follow,
}: {
  clock: ResonanceClock;
  surface?: boolean;
  interior?: boolean;
  focus: ResonantMoon;
  source?: ResonantMoon | 'jupiter';
  compare?: (id: ResonantMoon | 'jupiter') => void;
  follow: (id?: ResonantMoon) => void;
}) {
  const partner = source && source !== 'jupiter' ? source : undefined;
  const svg = useRef<SVGSVGElement>(null);
  const hold = useRef<number | undefined>(undefined);
  const drag = useRef<{
    pointer: number;
    id?: ResonantMoon;
    startX: number;
    startY: number;
    tap: boolean;
    held?: boolean;
    peak?: FlexLeg;
  } | null>(null);
  const centers = useRef(new Map<ResonantMoon, { x: number; y: number }>());
  const eccentricity = useRef({ io: 0, europa: 0, ganymede: 0 });
  useLayoutEffect(() => {
    const root = svg.current!;
    const bodies = new Map(
      moons.map((id) => {
        const group = root.querySelector<SVGGElement>('[data-moon="' + id + '"]')!;
        return [
          id,
          {
            group,
            point: group.querySelector('ellipse')!,
            track: root.querySelector<SVGEllipseElement>('[data-orbit="' + id + '"]')!,
            arc: root.querySelector<SVGPathElement>('[data-sweep="' + id + '"]')!,
            angle: 0,
            x: 0,
            y: 0,
          },
        ];
      }),
    );
    const links = pairs.map(([a, b]) => ({
      a,
      b,
      line: root.querySelector<SVGLineElement>('[data-link="' + a + '"]')!,
    }));
    const spoke = root.querySelector<SVGLineElement>('[data-spoke]')!;
    const link = root.querySelector<SVGLineElement>('[data-tide-link]')!;
    const companion = partner;
    const gauges = root.querySelectorAll<SVGGElement>('[data-gradient]');
    const lobes=root.querySelector<SVGGElement>('[data-flex]');
    let last=-1;
    const draw = (id: ResonantMoon) => {
      const { angle, eccentricity: e, stretch } = clock.figures[id];
      if (id==='io' && lobes && last!==e) {
        last=e;
        const peak=flexPeak(e);
        lobes.setAttribute('opacity', String(Math.min(1, peak.power*4)));
        lobes.querySelector('path')!.setAttribute('d',flexBand(e));
        lobes.querySelector('rect')!.setAttribute('transform','translate('+peak.x+' '+peak.y+') rotate(45)');
      }
      const body = bodies.get(id)!;
      const d = distance(id, angle, e);
      if (e !== eccentricity.current[id]) {
        body.track.setAttribute('cx', String(-radius[id] * e * Math.cos(beats[id].peri)));
        body.track.setAttribute('ry', String(radius[id] * Math.sqrt(1 - e * e)));
        eccentricity.current[id] = e;
      }
      body.angle = angle;
      body.x = d * Math.cos(angle);
      body.y = -d * Math.sin(angle);
      const sweep = clock.mapSweep(id);
      if (sweep) {
        // Two arcs also draw a complete orbit when the endpoints coincide.
        const at = (a: number) => {
          const d = distance(id, a, e);
          return d*Math.cos(a) + ' ' + -d*Math.sin(a);
        };
        const axis = radius[id];
        const arc = ' A' + axis + ' ' + axis*Math.sqrt(1-e*e) + ' 0 0 ' + (sweep>0 ? '0 ' : '1 ');
        body.arc.setAttribute('d', 'M'+at(angle-sweep)+arc+at(angle-sweep/2)+arc+at(angle));
      } else if (body.arc.hasAttribute('d')) body.arc.removeAttribute('d');
      centers.current.set(id, body);
      body.group.setAttribute('transform', 'rotate(' + (-angle * 360) / tau + ')');
      body.point.setAttribute('cx', String(d));
      body.point.setAttribute('rx', String(size[id] * stretch));
      body.point.setAttribute('ry', String(size[id] / Math.sqrt(stretch)));
      for (const { a, b, line } of links) {
        if (id !== a && id !== b) continue;
        const left = bodies.get(a)!,
          right = bodies.get(b)!;
        const delta = left.angle - right.angle;
        const intensity = conjunctionStrength(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
        line.setAttribute('opacity', String(intensity));
        if (intensity > 0) {
          line.setAttribute('x1', String(left.x));
          line.setAttribute('y1', String(left.y));
          line.setAttribute('x2', String(right.x));
          line.setAttribute('y2', String(right.y));
        }
      }
      if (companion && (id === focus || id === companion)) {
        const a = bodies.get(focus)!, b = bodies.get(companion)!;
        const angle = Math.atan2(a.y - b.y, a.x - b.x) * 360 / tau;
        gauges[0].setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') rotate(' + angle + ')');
        gauges[1].setAttribute('transform', 'translate(' + b.x + ' ' + b.y + ') rotate(' + (angle + 180) + ')');
        link.setAttribute('x1', String(a.x));
        link.setAttribute('y1', String(a.y));
        link.setAttribute('x2', String(b.x));
        link.setAttribute('y2', String(b.y));
        // Diagram spacing is compressed. Use the same angular separation
        // and mean radii as the 3D arrows for the varying emphasis.
        const strength = relativeTide(focus, companion, b.angle - a.angle);
        if (surface) {
          const width = gradientWidth(strength);
          for (const gauge of gauges) {
            gauge.firstElementChild!.setAttribute('stroke-width', String(width + 2.2));
            gauge.lastElementChild!.setAttribute('stroke-width', String(width));
          }
        }
        link.setAttribute('opacity', String(.42 + .58 * Math.sqrt(strength)));
      }
      if (id !== focus) return;
      spoke.setAttribute('transform', 'rotate(' + (-angle * 360) / tau + ')');
      spoke.setAttribute('x2', String(d));
      root.setAttribute('aria-valuenow', String(Math.round((((angle + tau) % tau) * 360) / tau) % 360));
    };
    // A tap can add the arcs between renders, even with the sky paused.
    // Place them on the last rendered moons before the first SVG paint.
    moons.forEach(draw);
    return clock.observeMoons(draw);
  }, [clock, focus, partner, interior, surface]);

  useEffect(() => {
    function cancel() {
      clearTimeout(hold.current);
      if (drag.current) clock.endScrub();
      drag.current = null;
    }
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, [clock, focus]);
  function seek(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = 168 / rect.width;
    const x = (e.clientX - rect.left - rect.width / 2) * scale;
    const y = (e.clientY - rect.top - rect.height / 2) * scale;
    const r = Math.hypot(x, y);
    const angle = Math.atan2(-y, x);
    if (!drag.current) {
      // Pick the nearest visible disk before resolving the nearest track.
      // A press on a moving disk must not seek until it becomes a drag.
      const gap = (id: ResonantMoon) => Math.abs(distance(id, angle, eccentricity.current[id]) - r);
      let id: ResonantMoon | undefined;
      let closest = Infinity;
      for (const [moon, center] of centers.current) {
        const d = Math.hypot(center.x - x, center.y - y);
        if (d < closest) {
          id = moon;
          closest = d;
        }
      }
      const hit = id !== undefined && closest <= (e.pointerType === 'touch' ? 12 : 9);
      if (!hit) id = moons.reduce((a, b) => (gap(a) < gap(b) ? a : b));
      const peak=interior && !hit && flexPeak(eccentricity.current.io);
      const atPeak=peak && peak.power>=.01 && Math.hypot(x-peak.x,Math.abs(y)-peak.y)<(e.pointerType==='touch'?10:7);
      drag.current = {
        pointer: e.pointerId,
        id: r < 18 ? undefined : id,
        startX: e.clientX,
        startY: e.clientY,
        tap: hit || r < 18 || !!atPeak,
        peak: atPeak ? (y>0?'inbound':'outbound') : undefined,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      // Capture the moon at press time. Its orbit keeps advancing under
      // a stationary finger, including while the field changes.
      const pressed = drag.current;
      if (compare && pressed.tap && !pressed.peak && pressed.id !== focus) {
        hold.current = window.setTimeout(() => {
          if (drag.current !== pressed || !pressed.tap) return;
          pressed.held = true;
          compare(pressed.id ?? 'jupiter');
        }, 450);
      }
    }
    const gesture = drag.current;
    if (gesture.tap && Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) < 5) return;
    clearTimeout(hold.current);
    gesture.tap = false;
    const { id } = gesture;
    if (!id || r < 18) return;
    clock.scrubPhase(phaseAt(id, clock.current, angle, eccentricity.current[id]));
  }
  function release(e: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointer !== e.pointerId) return;
    clearTimeout(hold.current);
    const { tap, held, id, peak } = drag.current;
    drag.current = null;
    clock.endScrub();
    if (e.type === 'pointerup' && tap && !held) {
      if (peak) holdFlex(clock,peak);
      else follow(id);
    }
  }
  return (
    <svg
      ref={svg}
      className="io-orbit-guide"
      viewBox="-84 -84 168 168"
      overflow="visible"
      role="slider"
      aria-label={names[focus] + ' orbital longitude in degrees'}
      aria-keyshortcuts={surface ? '1 2 3' : interior?'F':undefined}
      aria-description={surface ? 'Drag to turn the sky. Select a dot or press 1 for Io, 2 for Europa or 3 for Ganymede to compare tides. Enter closes the map.' : (interior?'F pauses at the next flex peak. ':'')+(partner ? 'The longer mint arc marks the moon experiencing the stronger tidal gradient. ' : '')+'Page Up and Page Down follow another moon. Enter returns to Jupiter. Hold a neighboring moon or Jupiter to toggle its tide. Follow the highlighted moon to swap roles.'}
      data-tide-source={source}
      onContextMenu={e => e.preventDefault()}
      data-follow={focus}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={0}
      tabIndex={0}
      onKeyDown={(e) => {
        if (interior && e.key.toLowerCase()==='f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          holdFlex(clock,'next');
          return;
        }
        if (surface && !e.ctrlKey && !e.metaKey && !e.altKey && ['1', '2', '3'].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) follow(moons[Number(e.key) - 1]);
          return;
        }
        if (e.key === 'Enter' || (!surface && ['PageUp', 'PageDown'].includes(e.key))) {
          e.preventDefault();
          e.stopPropagation();
          const next = moons.indexOf(focus) + (e.key === 'PageUp' ? 1 : -1);
          follow(e.key === 'Enter' ? undefined : moons[(next + moons.length) % moons.length]);
          return;
        }
        const direction = (
          { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 } as Record<string, number>
        )[e.key];
        if (!direction && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        e.stopPropagation();
        const degrees = Number(e.currentTarget.getAttribute('aria-valuenow'));
        const next =
          e.key === 'Home' ? 0 : e.key === 'End' ? 359 : degrees + direction * (e.shiftKey ? 15 : 1);
        clock.scrubPhase(phaseAt(focus, clock.current, (next * tau) / 360, eccentricity.current[focus]));
        clock.endScrub();
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary) {
          clearTimeout(hold.current);
          if (drag.current) drag.current.tap = false;
          return;
        }
        if (e.button !== 0 || drag.current !== null) return;
        seek(e);
      }}
      onPointerMove={(e) => {
        if (drag.current?.pointer === e.pointerId) seek(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <title>{surface ? 'Drag to turn the sky. Tap a moon to compare tides or Jupiter to close.' :
        'Tap to follow, drag to change time, or hold another moon or Jupiter to toggle its tide. Tap the highlighted moon to swap roles.'}</title>
      <defs>
        <radialGradient id="io-map-shadow" cx="65%" cy="30%" r="70%">
          <stop offset="30%" stopColor="#fff" stopOpacity=".05" />
          <stop offset="80%" stopColor="#171325" stopOpacity=".42" />
          <stop offset="100%" stopColor="#050814" stopOpacity=".95" />
        </radialGradient>
        <clipPath id="io-map-disk">
          <circle r="16" />
        </clipPath>
      </defs>
      {interior && <g data-flex="" pointerEvents="none" opacity="0">
        <g id="io-flex-leg">
          <path fill="#fa6326" fillOpacity=".87" />
          <rect x="-3.3" y="-3.3" width="6.6" height="6.6" fill="#fff7cd" stroke="#ab360e" strokeWidth="1.4" />
        </g>
        <use href="#io-flex-leg" transform="scale(1 -1)" />
      </g>}
      {moons.map((id) => (
        <ellipse
          key={id}
          data-orbit={id}
          rx={radius[id]}
          ry={radius[id]}
          fill="none"
          stroke={beats[id].color}
          strokeWidth="1.15"
          opacity={id === focus ? 0.84 : 0.52}
        />
      ))}
      {moons.map(id => (
        <path key={id} data-sweep={id} fill="none" stroke={beats[id].color}
          strokeWidth="3" strokeLinecap="round" pointerEvents="none" />
      ))}
      <line data-spoke="" x1="15" x2={radius[focus]} stroke={beats[focus].color} strokeWidth="1.6" pointerEvents="none" />
      {pairs.map(([a]) => (
        <line key={a} data-link={a} stroke="#ffcb71" strokeWidth="2.5" opacity={0} />
      ))}
      <line data-tide-link="" stroke="#42ffcb" strokeWidth="2.2" strokeDasharray="4 2.5"
        visibility={source && source !== 'jupiter' ? 'visible' : 'hidden'} pointerEvents="none" />
      {partner && [focus, partner].map(id => {
        const half = gradientArc(id, id === focus ? partner : focus) / 2;
        const x = gradientRadius * Math.cos(half), y = gradientRadius * Math.sin(half);
        const d = `M${x} ${-y} A${gradientRadius} ${gradientRadius} 0 ${half > Math.PI / 2 ? 1 : 0} 1 ${x} ${y}`;
        return (
          <g key={id} data-gradient={id} fill="none" pointerEvents="none">
            <path d={d} stroke="#031421" strokeWidth="4.6" />
            <path d={d} stroke="#5cffd8" strokeWidth="2.4" />
          </g>
        );
      })}
      {moons.map((id) => (
        <g key={id} data-moon={id} data-active={id === focus}>
          <ellipse
            cx={radius[id]}
            rx={size[id]}
            ry={size[id]}
            fill={beats[id].color}
            stroke={id === source ? '#42ffcb' : '#fff5db'}
            strokeWidth={id === source ? 2.4 : id === focus ? 1.2 : 0.65}
          />
        </g>
      ))}
      <g clipPath="url(#io-map-disk)">
        <image href="/textures/2k/jupiter_diffuse.jpg" x="-36" y="-16" width="64" height="32" />
        <circle r="16" fill="url(#io-map-shadow)" />
      </g>
      {source === 'jupiter' && <circle r="16" fill="none" stroke="#ffcb71" strokeWidth="2" />}
    </svg>
  );
}
