import {sweepPicker} from './sweepPick';
import { pickRecord } from './recordPick';
import { orbitDrag } from './orbitDrag';
import { glance } from './flightControls';
import { takeAim, opticalScale, surface } from './optics';
import { stopHop } from './moonHop';
import { releaseReturn } from './dragonflyReturn';
import { releaseShore } from './coastalGuide';
import { adjustHeight } from './flight';
import { MathUtils, type Scene, type Camera } from 'three';
import { canFrameOrbit, wholeOrbitZoom, surfacePitch, resolveGesture, type Pilot } from './model';
import type { Destination } from '../visit/picking';

// A screen tap or a future controller ray can submit the same target and intent.
export function bindInput(
  el: HTMLCanvasElement,
  pickBody: (x: number, y: number) => Destination | undefined,
  current: () => Pilot,
  scene: Scene,
  camera: Camera,
  pathTime: (x:number,y:number)=>number|undefined,
  markGround: (x: number, y: number, target?: Destination) => boolean,
) {
  // Replay bodies share a projected disk. Taps anywhere reveal playback
  // controls instead of selecting a hidden Explore mesh behind the sky.
  const pick = (x: number, y: number) => (current().aim.eclipse ? undefined : pickBody(x, y));
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const points = new Map<number, { x: number; y: number }>();
  let x = 0,
    y = 0,
    drag = false,
    pinch = false,
    gap = 0,
    held = false,
    timer = 0,
    lastUp = -Infinity;
  const sweeps=sweepPicker(scene);
  let trail:ReturnType<typeof sweeps.screen>;
  function preview(px?:number,py?:number,pixels=8){
    if(trail)trail.clock.previewSweep();
    trail=undefined;
    const {alignmentClock:clock,cinema,place}=current();
    if(clock && !cinema && !place.moon && px!==undefined && py!==undefined){
      trail=sweeps.screen(clock,camera,el,px,py,pixels);
      if(trail)clock.previewSweep(trail.fraction, trail.fraction < 0 ? trail.time : -1);
    }
  }
  let path: { pointer: number; time: number; drive: NonNullable<Pilot['drive']> } | undefined;
  function dropPath() {
    path?.drive.scrub.end(path.pointer);
    path = undefined;
  }
  let record: ReturnType<typeof pickRecord>;
  let target: Destination | undefined;
  let orbit: ReturnType<typeof orbitDrag>;
  function dropOrbit() {
    orbit?.clock.endScrub();
    orbit = undefined;
  }
  let looking: Pilot['aim'] | undefined;
  let midpoint = 0;
  let initialGap = 0;
  let gesture: 'look' | 'zoom' | undefined;
  function midpointX() {
    const [a, b] = [...points.values()];
    return (a.x + b.x) / 2;
  }
  function freeFlight() {
    const { aim } = current();
    return aim.cruise?.moving && !aim.descent && !aim.shoreRun && !aim.homeward && !aim.hop;
  }
  function look(dx: number) {
    const { aim, send, place } = current();
    if (!looking) send('hide');
    looking = aim;
    takeAim(aim, place);
    aim.course ??= aim.yaw;
    aim.yaw -= dx * 0.009 * Math.min(1, opticalScale(aim, place));
  }
  const marker = document.createElement('i');
  marker.className = 'pilot-marker';
  marker.hidden = true;
  el.parentElement?.appendChild(marker);
  let idleTimer = 0;
  function mark(px: number, py: number, hit?: Destination) {
    marker.classList.toggle('pilot-marker--part', !!hit?.craftPart || !!hit?.caster);
    clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      marker.hidden = true;
    }, 800);
    marker.hidden = current().cinema;
    marker.style.transform = 'translate(' + px + 'px,' + py + 'px)';
  }
  function takeControl({ aim, send, rise }: Pilot) {
    rise?.release();
    if (!aim.shoreRun && !aim.homeward && !aim.hop) return;
    stopHop(aim);
    releaseReturn(aim);
    releaseShore(aim);
    send('settled');
  }
  let returnedAt = -Infinity;
  function zoom(ratio: number) {
    // Consume the end of a pinch or trackpad gesture after changing views.
    if (ratio > 1 && performance.now() - returnedAt < 450) return;
    takeControl(current());
    const { aim, send, place } = current();
    if (aim.cruise?.moving) {
      adjustHeight(place.moon ?? place.planet, aim.cruise, ratio);
      send('hide');
      return;
    }
    if (aim.dragonfly) {
      aim.dragonfly.framing = false;
      const zoom = aim.dragonfly.zoom * ratio;
      if (zoom > 1.34) {
        returnedAt = lastUp = performance.now();
        send('back');
      } else {
        aim.dragonfly.zoom = MathUtils.clamp(zoom, 0.14, 1.34);
        send('hide');
      }
      return;
    }
    // Ease back out of a narrow orbit lens before increasing orbit radius.
    if (!surface(place) && aim.optical && aim.optical < 1 && ratio > 1) {
      aim.optical = Math.min(1, aim.optical * ratio);
      send('hide');
      return;
    }
    const v = aim.zoom * ratio;
    const limit = canFrameOrbit(place) ? wholeOrbitZoom : 1.62;
    if (v > limit && place.level !== 'system' && performance.now() - lastUp > 950) {
      lastUp = performance.now();
      if (place.feature === 'europa-eclipse' && place.level === 'surface') returnedAt = lastUp;
      send('up');
      return;
    }
    aim.zoom = MathUtils.clamp(
      v,
      surface(place) ? 0.023 : place.level === 'orbit' && place.moon ? 0.12 : 0.42,
      place.level === 'system' ? 1.6 : limit,
    );
    send('hide');
  }
  function distance() {
    const [a, b] = [...points.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  el.addEventListener(
    'contextmenu',
    (e) => {
      e.preventDefault();
      const body = pick(e.clientX, e.clientY);
      if (markGround(e.clientX, e.clientY, body)) return;
      current().send('inspect', body);
    },
    opts,
  );
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      clearTimeout(timer);
      if (points.size > 1) {
        preview();
        dropOrbit();
        dropPath();
        pinch = true;
        initialGap = gap = distance();
        midpoint = midpointX();
        gesture = undefined;
        marker.hidden = true;
        return;
      }
      x = e.clientX;
      y = e.clientY;
      drag = held = pinch = false;
      target = pick(x, y);
      const drive = current().drive;
      if (!target && drive?.flight?.guide) {
        const time = pathTime(x, y);
        if (time !== undefined) {
          path = { pointer: e.pointerId, time, drive };
          return;
        }
      }
      record = !target && current().alignmentClock?.counting ? pickRecord(scene, camera, el, x, y) : undefined;
      if(!target && !record)preview(x,y,e.pointerType==='mouse'?9:15);
      else preview();
      if (trail && trail.fraction < 0) orbit = sweeps.drag(trail.clock,camera,el,trail.time);
      else if (target?.kind === 'moon') orbit = orbitDrag(current(), target.id, scene, camera, el, x, y);
      if (target || record) mark(x, y, target);
      if (e.pointerType !== 'mouse')
        timer = window.setTimeout(() => {
          if(trail)return;
          held = true;
          marker.hidden = true;
          if (markGround(x, y, target)) return;
          current().send(...resolveGesture('screen', 'hold', target));
        }, 520);
    },
    opts,
  );
  el.addEventListener(
    'pointermove',
    (e) => {
      const p = points.get(e.pointerId);
      if (!p) {
        if (e.pointerType === 'mouse') {
          const hit = pick(e.clientX, e.clientY);
          if (hit || (current().drive?.flight?.guide && pathTime(e.clientX,e.clientY)!==undefined) || (current().alignmentClock?.counting && pickRecord(scene, camera, el, e.clientX, e.clientY))) mark(e.clientX, e.clientY, hit);
          else {
            marker.hidden = true;
            preview(e.clientX,e.clientY);
            return;
          }
          preview();
        }
        return;
      }
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pinch) {
        if (points.size === 2) {
          // Both touch points can arrive separately in the same frame.
          // Measure them together before deciding whether this is a pinch.
          if (!pending) pending = requestAnimationFrame(updatePair);
        }
        return;
      }
      if (held || (!drag && Math.hypot(p.x - x, p.y - y) < 6)) return;
      clearTimeout(timer);
      marker.hidden = true;
      preview();
      const { aim, send, place } = current();
      if (path && path.pointer === e.pointerId) {
        const drive = current().drive;
        if (drive?.flight && drive.flight === path.drive.flight) {
          if (!drag) {
            drive.grabPath(e.pointerId, path.time);
            send('hide');
          }
          drive.scrub.move(e.pointerId, drive.flight, pathTime(p.x, p.y), drive.motion);
        }
        drag = true;
        return;
      }
      if (orbit && orbit.clock === current().alignmentClock && !place.moon) {
        if (!drag) {
          // A held conjunction becomes an ordinary pause when moved away.
          if (orbit.clock.held) send('pause');
          send('hide');
          drag = true;
        }
        orbit.move(p.x, p.y);
        return;
      }
      if ((looking || (!drag && e.shiftKey)) && freeFlight()) {
        drag = true;
        look(dx);
        return;
      }
      if (!drag) {
        takeControl(current());
        send('hide');
      }
      drag = true;
      if (aim.dragonfly) {
        const orbit = aim.dragonfly;
        orbit.framing = false;
        const rate = 0.009 * Math.min(1, orbit.zoom);
        orbit.yaw -= dx * rate;
        orbit.elevation = MathUtils.clamp(orbit.elevation + dy * rate, 0.09, Math.PI / 2 - 0.012);
        return;
      }
      takeAim(aim, place);
      const sensitivity = Math.min(1, opticalScale(aim, place));
      aim.course = undefined;
      aim.yaw -= dx * 0.006 * sensitivity;
      const sky = place.level === 'sky' || place.level === 'surface';
      const pitch = aim.pitch + dy * 0.0065 * sensitivity;
      const moon = place.level === 'surface';
      aim.pitch = sky
        ? surfacePitch(moon, pitch, place.moon ?? place.planet) -
          surfacePitch(moon, 0, place.moon ?? place.planet)
        : MathUtils.clamp(pitch, -1.85, 1);
    },
    opts,
  );
  let pending = 0;
  function updatePair() {
    pending = 0;
    if (points.size !== 2) return;
    const d = distance();
    // Distinguish two fingers travelling together from spreading
    // them apart. Lock the gesture until lift to avoid altitude drift.
    const shift = midpointX() - midpoint;
    if (!gesture && freeFlight()) {
      if (Math.abs(shift) > 9 && Math.abs(shift) > Math.abs(d - initialGap) * 0.7) gesture = 'look';
      else if (Math.abs(d - initialGap) > 16) gesture = 'zoom';
      else return;
    }
    if (gesture === 'look') {
      if (freeFlight()) look(shift);
      midpoint += shift;
    } else if (gap > 0 && d > 0) zoom(gap / d);
    gap = d;
  }
  function finish(e: PointerEvent) {
    if (pending && points.has(e.pointerId)) {
      cancelAnimationFrame(pending);
      updatePair();
    }
    if (!points.delete(e.pointerId)) return;
    dropOrbit();
    if (path?.pointer === e.pointerId) {
      if (e.type === 'pointerup' && !drag && current().drive?.flight === path.drive.flight)
        path.drive.seek(path.time);
      dropPath();
      marker.hidden = true;
      return;
    }
    if (looking && points.size < 2) {
      if (looking === current().aim && freeFlight()) glance(looking, 'look-ahead');
      looking = undefined;
    }
    clearTimeout(timer);
    marker.hidden = true;
    const past=trail;
    preview();
    if (e.type === 'pointerup' && !pinch && !drag && !held && Math.hypot(e.clientX - x, e.clientY - y) < 6) {
      if(past && past.clock===current().alignmentClock){
        if (past.fraction >= 0 || past.clock.comparingCallisto()) past.clock.selectSweep(past.time);
        return;
      }
      const drive=current().drive;
      if (!target && drive?.flight?.guide) {
        const time=pathTime(e.clientX,e.clientY);
        if (time!==undefined) {
          drive.seek(time);
          return;
        }
      }
      if (record && current().alignmentClock?.revisit(record)) return;
      current().send(...resolveGesture('screen', 'select', target));
    }
  }
  el.addEventListener('pointerup', finish, opts);
  el.addEventListener('pointercancel', finish, opts);
  el.addEventListener('lostpointercapture', finish, opts);
  el.addEventListener(
    'pointerleave',
    () => {
      preview();
      marker.hidden = true;
    },
    opts,
  );
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(MathUtils.clamp(e.deltaY * (e.deltaMode ? 18 : 1) * 0.0015, -0.35, 0.35)));
    },
    { ...opts, passive: false },
  );
  return () => {
    preview();
    clearTimeout(idleTimer);
    cancelAnimationFrame(pending);
    dropOrbit();
    dropPath();
    abort.abort();
    clearTimeout(timer);
    marker.remove();
  };
}
