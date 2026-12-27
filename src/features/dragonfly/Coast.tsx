import { pickSurvey, surveyDuration, surveyLine, surveyPose, surveyStart } from './survey';
import { coastLight, projectedOffset } from './coastLight';
import { useLayoutEffect, useImperativeHandle, useEffect, useRef, useState, type RefObject } from 'react';

const aspect = 2746 / 2687;
const kraken = { x: .69, y: .66, zoom: 5 };
type Crop = typeof kraken & { routeSeconds?: number };
export type CoastMemory = { pose: Crop; seek: (seconds: number) => void; zoom: (scale: number) => void };
export type CoastControl = { handle: RefObject<CoastMemory | null>; initial?: Crop; revision: number };
type Point = { x: number; y: number };
function contact(points: Map<number, Point>) {
  const [a, b] = points.values();
  return b ? { x: (a.x+b.x)/2, y: (a.y+b.y)/2, span: Math.hypot(a.x-b.x,a.y-b.y) } : {...a, span: 0};
}
function bound(value: number, span: number) {
  const edge = Math.min(.5, span/2);
  return Math.max(edge, Math.min(1-edge, value));
}

export function Coast({report, memory, aerial, guiding, hold, resume, fallback, routeReady}: {routeReady: (active: boolean) => void; resume: () => void; guiding: boolean; hold: () => void; aerial: boolean; fallback: () => void; memory: CoastControl; report: (status: 'ready' | 'failed') => void}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [decoded, loaded] = useState(false);
  const [unavailable, fail] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const points = useRef(new Map<number, Point>());
  const [size, resize] = useState({w: 0, h: 0});
  const [pose, set] = useState(memory.initial ?? (guiding ? surveyStart : kraken));
  const [onRoute, markRoute] = useState(guiding || memory.initial?.routeSeconds !== undefined);
  useEffect(() => {
    routeReady(onRoute);
    return () => routeReady(false);
  }, [onRoute, routeReady]);
  const elapsed = useRef(memory.initial?.routeSeconds ?? 0);
  const [preview, previewTime] = useState<number>();
  const scrub = useRef<{ id: number; seconds: number; play?: Point } | null>(null);
  const [destination, recenter] = useState<number>();
  const seek = (seconds: number) => {
    if (guiding) hold();
    elapsed.current = seconds;
    markRoute(true);
    scrub.current = null;
    previewTime(undefined);
    recenter(seconds);
  };
  const stopRoute = () => {
    recenter(undefined);
    scrub.current = null;
    previewTime(undefined);
    if (guiding) hold();
    markRoute(false);
    elapsed.current = 0;
  };
  useEffect(() => {
    const el = stage.current!;
    const observer = new ResizeObserver(() => resize({w: el.clientWidth, h: el.clientHeight}));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const width = Math.max(1, Math.min(size.w, size.h * aspect));
  const w = width * pose.zoom;
  const h = w / aspect;
  const x = bound(pose.x, size.w/w);
  const y = bound(pose.y, size.h/h);

  const frame = useRef({x,y,w,fallback,aerial,hold});
  useLayoutEffect(() => { frame.current = {x,y,w,fallback,aerial,hold}; });
  // Start a new path from the current crop. Returning from the radar
  // comparison or resuming a pause retains the route clock.
  const start = useRef(pose);
  const departure = useRef(pose);
  useLayoutEffect(() => { start.current = {x,y,zoom:pose.zoom}; },[x,y,pose.zoom]);
  // Keep the chart still under the finger. Only after release bring
  // the selected point to the center, ready for the next flight.
  useLayoutEffect(() => {
    if (destination === undefined) return;
    const from = start.current;
    const to = surveyPose(destination);
    const began = performance.now();
    const immediate = aerial || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let request = 0;
    function step(now: number) {
      const t = immediate ? 1 : Math.min(1, Math.max(0, now - began) / 380);
      const f = t*t*(3-2*t);
      set({x:from.x+(to.x-from.x)*f, y:from.y+(to.y-from.y)*f, zoom:from.zoom+(to.zoom-from.zoom)*f});
      if (t === 1) recenter(undefined);
      else request = requestAnimationFrame(step);
    }
    step(began);
    return () => cancelAnimationFrame(request);
  }, [destination, aerial]);
  useEffect(() => {
    if (!guiding || !decoded) return;
    if (elapsed.current >= 0) departure.current = start.current;
    const from = departure.current;
    if (elapsed.current >= surveyDuration) elapsed.current = 0;
    if (!elapsed.current && (from.x !== surveyStart.x || from.y !== surveyStart.y || from.zoom !== surveyStart.zoom)) {
      elapsed.current = -2.4;
    }
    let previous = performance.now();
    let request = 0;
    function advance(now:number) {
      const dt = Math.max(0, Math.min(.08,(now-previous)/1000));
      previous = now;
      const t = elapsed.current = Math.min(surveyDuration,elapsed.current + dt);
      if (t < 0) {
        const f = 1 + t/2.4;
        const mix = f*f*(3-2*f);
        set({x:from.x+(surveyStart.x-from.x)*mix, y:from.y+(surveyStart.y-from.y)*mix,
          zoom:from.zoom+(surveyStart.zoom-from.zoom)*mix});
      } else {
        markRoute(true);
        set(surveyPose(t));
      }
      if (t === surveyDuration) frame.current.hold();
      else request = requestAnimationFrame(advance);
    }
    request = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(request);
  }, [guiding, decoded]);

  const tilt = useRef(0);
  const [returning, retain] = useState(false);
  const active = decoded && (aerial || returning);
  useEffect(() => {
    if (!active) return;
    const surface = canvas.current!;
    const stop = () => { retain(false); fail(true); frame.current.fallback(); };
    let renderer;
    try { renderer = coastLight(surface,image.current!); }
    catch { stop(); return; }
    const scene = renderer;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let request = 0;
    let previous = -Infinity;
    let last: typeof frame.current | undefined;
    let seconds = 0, phase = 0;
    function draw(now: number) {
      const focus = frame.current;
      if (!last) retain(true);
      if (last !== focus || (!reduced && now - previous >= 1000/45)) {
        const dt = last ? Math.min(.08,(now-previous)/1000) : 0;
        previous = now;
        last = focus;
        if (!reduced) seconds += dt;
        const step = reduced ? 1 : dt/1.25;
        phase = focus.aerial ? Math.min(1,phase+step) : Math.max(0,phase-step);
        tilt.current = phase*phase*(3-2*phase);
        scene.draw(focus.x,focus.y,focus.w,tilt.current,seconds);
        if (!focus.aerial && !phase) {
          retain(false);
          return;
        }
      }
      request = requestAnimationFrame(draw);
    }
    surface.addEventListener('webglcontextlost',stop);
    request = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(request);
      surface.removeEventListener('webglcontextlost',stop);
      tilt.current = 0;
      scene.dispose();
    };
  }, [active]);

  useImperativeHandle(memory.handle, () => ({
    get pose() {
      return {x, y, zoom:pose.zoom, routeSeconds: onRoute ? elapsed.current : undefined};
    },
    seek,
    zoom: scale => {
      stopRoute();
      set(old => ({x, y, zoom: Math.max(1, Math.min(12, old.zoom * scale))}));
    },
  }));

  // Work in normalized plate coordinates. Keep the same coastline under
  // the fingers even when both the midpoint and the pinch distance move.
  function move(a: Point, b: Point, factor: number) {
    stopRoute();
    const rect = stage.current!.getBoundingClientRect();
    const cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
    const from = projectedOffset(a.x-cx,a.y-cy,rect.height,tilt.current);
    const to = projectedOffset(b.x-cx,b.y-cy,rect.height,tilt.current);
    set(old => {
      const zoom = Math.max(1, Math.min(12, old.zoom * factor));
      const before = width * old.zoom, after = width * zoom;
      const dx = from.x/before - to.x/after;
      const dy = from.y/before - to.y/after;
      return {
        zoom,
        x: bound(bound(old.x,size.w/before)+dx, size.w/after),
        y: bound(bound(old.y,size.h*aspect/before)+dy*aspect, size.h*aspect/after),
      };
    });
  }
  const marker = preview ?? destination;
  const pin = marker === undefined ? pose : surveyPose(marker);
  function alongRoute(px: number, py: number, radius: number) {
    const rect = image.current!.getBoundingClientRect();
    return pickSurvey((px-rect.left)*2746/rect.width, (py-rect.top)*2687/rect.height, radius*2746/rect.width);
  }
  return (
    <div className="dragonfly-map__coast" ref={stage} tabIndex={0} role="group"
      aria-label="Explore Cassini radar. Arrow keys pan, plus and minus zoom, Home returns to Kraken Mare."
      onKeyDown={e => {
        const rect = e.currentTarget.getBoundingClientRect();
        const mid = {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
        if (onRoute && !aerial && (e.key === 'PageUp' || e.key === 'PageDown'))
          seek(Math.max(0, Math.min(surveyDuration, elapsed.current + (e.key === 'PageUp' ? 2 : -2))));
        else if (e.key === 'Home') { stopRoute(); set(kraken); }
        else if (['+','=','-'].includes(e.key)) move(mid,mid,e.key === '-' ? 1/1.5 : 1.5);
        else if (e.key.startsWith('Arrow')) move(mid,{
          x:mid.x+80*(Number(e.key==='ArrowLeft')-Number(e.key==='ArrowRight')),
          y:mid.y+80*(Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')),
        },1);
        else return;
        e.stopPropagation();
        e.preventDefault();
      }}
      onWheel={e => move(e.nativeEvent,e.nativeEvent,Math.exp(-.002*e.deltaY))}
      onDoubleClick={e => {
        if (aerial || !onRoute || alongRoute(e.clientX,e.clientY,24) === undefined)
          move(e.nativeEvent,e.nativeEvent,pose.zoom >= 10 ? .5 : 2);
      }}
      onPointerDown={e => {
        if (e.button !== 0) return;
        if (guiding) hold();
        e.currentTarget.setPointerCapture(e.pointerId);
        if (!aerial && onRoute && !returning && !points.current.size) {
          const radius = e.pointerType === 'mouse' ? 16 : 24;
          const seconds = alongRoute(e.clientX,e.clientY,radius);
          if (seconds !== undefined) {
            const rect = image.current!.getBoundingClientRect();
            const overPin = Math.hypot(e.clientX-rect.left-pin.x*rect.width, e.clientY-rect.top-pin.y*rect.height) <= radius;
            const play = overPin ? {x:e.clientX,y:e.clientY} : undefined;
            scrub.current = { id:e.pointerId, seconds, play };
            if (!play) {
              recenter(undefined);
              previewTime(seconds);
            }
          }
        } else if (scrub.current) {
          scrub.current = null;
          previewTime(undefined);
        }
        points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
      }}
      onPointerMove={e => {
        const list = points.current;
        if (!list.has(e.pointerId)) return;
        const a = contact(list);
        list.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if (scrub.current?.id === e.pointerId) {
          const { play } = scrub.current;
          if (play && Math.hypot(e.clientX-play.x,e.clientY-play.y) < 7) return;
          scrub.current.play = undefined;
          recenter(undefined);
          const seconds = alongRoute(e.clientX,e.clientY,Infinity);
          if (seconds !== undefined) {
            scrub.current.seconds = seconds;
            previewTime(seconds);
          }
          return;
        }
        const b = contact(list);
        move(a,b,a.span > 1 && b.span > 1 ? b.span/a.span : 1);
      }}
      onPointerUp={e => {
        if (scrub.current?.id !== e.pointerId) return;
        if (scrub.current.play) {
          scrub.current = null;
          resume();
        } else seek(scrub.current.seconds);
      }}
      onLostPointerCapture={e => {
        points.current.delete(e.pointerId);
        if (scrub.current?.id === e.pointerId) {
          scrub.current = null;
          previewTime(undefined);
        }
      }}
    >
      <img aria-hidden={aerial} ref={image} src="/scenes/PIA17655-clear.jpg" draggable={false}
        alt="Cassini radar mosaic of Titan’s northern seas in false color, without place names"
        onLoad={() => { loaded(true); report('ready'); }} onError={() => report('failed')}
        style={{width:w, left:size.w/2-x*w, top:size.h/2-y*h}} />
      {!aerial && onRoute && (
        <svg viewBox="0 0 2746 2687" aria-label="Illustrated route over Kraken Mare. Drag the marker or use Page Up and Page Down to choose a point. Tap the marker or press Space to fly." role="img"
          style={{position:'absolute',pointerEvents:'none',width:w,height:h,left:size.w/2-x*w,top:size.h/2-y*h}}>
          <polyline points={surveyLine} fill="none" stroke="#130e0ba8" strokeWidth={4} vectorEffect="non-scaling-stroke" />
          <polyline points={surveyLine} fill="none" stroke="#ffe6ab" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <g transform={'translate('+pin.x*2746+' '+pin.y*2687+') scale('+2746/w+')'}>
            <circle r={preview === undefined ? 15 : 11} fill="#ffd183" stroke="#271916" strokeWidth={2}/>
            {preview === undefined && <path d="M-4 -6 L6 0 -4 6 Z" fill="#271916"/>}
          </g>
        </svg>
      )}
      {active && <canvas ref={canvas} aria-label="Artist’s view based on Cassini radar" />}
      {unavailable && !aerial && <p role="alert">Aerial view unavailable. Showing radar.</p>}
    </div>
  );
}
