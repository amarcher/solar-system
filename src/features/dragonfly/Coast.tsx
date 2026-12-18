import { surveyDuration, surveyLine, surveyPose, surveyStart } from './survey';
import { coastLight, projectedOffset } from './coastLight';
import { useLayoutEffect, useImperativeHandle, useEffect, useRef, useState, type RefObject } from 'react';

const aspect = 2746 / 2687;
const kraken = { x: .69, y: .66, zoom: 5 };
type Crop = typeof kraken & { routeSeconds?: number };
export type CoastMemory = { pose: Crop; zoom: (scale: number) => void };
export type CoastControl = { handle: RefObject<CoastMemory | null>; initial?: Crop };
type Point = { x: number; y: number };
function contact(points: Map<number, Point>) {
  const [a, b] = points.values();
  return b ? { x: (a.x+b.x)/2, y: (a.y+b.y)/2, span: Math.hypot(a.x-b.x,a.y-b.y) } : {...a, span: 0};
}
function bound(value: number, span: number) {
  const edge = Math.min(.5, span/2);
  return Math.max(edge, Math.min(1-edge, value));
}

export function Coast({report, memory, aerial, guiding, hold, fallback}: {guiding: boolean; hold: () => void; aerial: boolean; fallback: () => void; memory: CoastControl; report: (status: 'ready' | 'failed') => void}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [decoded, loaded] = useState(false);
  const [unavailable, fail] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const points = useRef(new Map<number, Point>());
  const [size, resize] = useState({w: 0, h: 0});
  const [pose, set] = useState(memory.initial ?? (guiding ? surveyStart : kraken));
  const [onRoute, markRoute] = useState(guiding || memory.initial?.routeSeconds !== undefined);
  const elapsed = useRef(memory.initial?.routeSeconds ?? 0);
  const stopRoute = () => {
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
  return (
    <div className="dragonfly-map__coast" ref={stage} tabIndex={0} role="group"
      aria-label="Explore Cassini radar. Arrow keys pan, plus and minus zoom, Home returns to Kraken Mare."
      onKeyDown={e => {
        const rect = e.currentTarget.getBoundingClientRect();
        const mid = {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
        if (e.key === 'Home') { stopRoute(); set(kraken); }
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
      onDoubleClick={e => move(e.nativeEvent,e.nativeEvent,pose.zoom >= 10 ? .5 : 2)}
      onPointerDown={e => {
        if (e.button !== 0) return;
        if (guiding) hold();
        e.currentTarget.setPointerCapture(e.pointerId);
        points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
      }}
      onPointerMove={e => {
        const list = points.current;
        if (!list.has(e.pointerId)) return;
        const a = contact(list);
        list.set(e.pointerId,{x:e.clientX,y:e.clientY});
        const b = contact(list);
        move(a,b,a.span > 1 && b.span > 1 ? b.span/a.span : 1);
      }}
      onLostPointerCapture={e => points.current.delete(e.pointerId)}
    >
      <img aria-hidden={aerial} ref={image} src="/scenes/PIA17655-clear.jpg" draggable={false}
        alt="Cassini radar mosaic of Titan’s northern seas in false color, without place names"
        onLoad={() => { loaded(true); report('ready'); }} onError={() => report('failed')}
        style={{width:w, left:size.w/2-x*w, top:size.h/2-y*h}} />
      {!aerial && onRoute && (
        <svg viewBox="0 0 2746 2687" aria-label="Illustrated route over Kraken Mare" role="img"
          style={{position:'absolute',pointerEvents:'none',width:w,height:h,left:size.w/2-x*w,top:size.h/2-y*h}}>
          <polyline points={surveyLine} fill="none" stroke="#ffe6ab" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <circle cx={pose.x*2746} cy={pose.y*2687} r={6*2746/w} fill="#ffd183" stroke="#271916" strokeWidth={2} vectorEffect="non-scaling-stroke"/>
        </svg>
      )}
      {active && <canvas ref={canvas} aria-label="Artist’s view based on Cassini radar" />}
      {unavailable && !aerial && <p role="alert">Aerial view unavailable. Showing radar.</p>}
    </div>
  );
}
