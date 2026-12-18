import { useLayoutEffect, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { getHorizontalPosition, nextHighMoon, nextMoonrise } from '../../astronomy/AstronomyService';
import { compassPoint } from '../../astronomy/skyFinder';
import { DEFAULT_OBSERVER } from '../../astronomy/types';
import { ObserverPicker } from '../../components/ui/ObserverPicker';
import { cycleAt, DAY, phaseAt } from './phases';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { moonHash, panBy } from './scene';
import type { MoonFrame } from './scene';
import './MoonLab.css';

interface Props {
  frameRef: React.RefObject<MoonFrame | null>;
  initialTime: number;
  onGround: (enabled: boolean) => void;
  onStopVoice?: () => void;
  onClose: () => void;
  onSky: (time: number) => void;
}

const calendar = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});
const rates = [
  [1, '1×'], [60, '1 min/s'], [600, '10 min/s'], [3600, '1 hr/s'], [21600, '6 hr/s'], [86400, '1 day/s'],
] as const;

export default function MoonLab({ onGround, frameRef, initialTime, onStopVoice, onClose, onSky }: Props) {
  const { observer } = useAstronomy();
  const timeMenu = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [{ time, cycle }, setTimeline] = useState(() => ({ time: initialTime, cycle: cycleAt(initialTime) }));
  function setTime(next: number) {
    // Move the slider window forward at new Moon, preserving the exact instant.
    setTimeline(prev => ({
      time: next,
      cycle: next > prev.cycle.end || next < prev.cycle.start ? cycleAt(next) : prev.cycle,
    }));
  }
  const phase = useMemo(() => phaseAt(time), [time]);
  const [answer, setAnswer] = useState('');
  const optionsMenu = useRef<HTMLDivElement>(null);
  const [share, setShare] = useState('');
  const [clean, setClean] = useState(false);

  const reduced = useReducedMotion();
  const [ground, setGround] = useState(() => location.hash.endsWith('/ground'));
  const [landed, setLanded] = useState(ground);
  const [riseEvent, setRiseEvent] = useState<{ time: number; site: typeof observer } | null>(null);
  const riseTime = riseEvent?.site === observer ? riseEvent.time : null;
  const marker = useRef<HTMLButtonElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const siteName = observer.latitude === DEFAULT_OBSERVER.latitude && observer.longitude === DEFAULT_OBSERVER.longitude
    ? 'Greenwich' : [observer.latitude, observer.longitude].map(n => n.toFixed(2) + '°').join(', ');
  const [initialShot] = useState(() => ground || location.hash.endsWith('/earth') ? 2 : /\/(orbit|rise)$/.test(location.hash) ? 1 : 0);
  const [rate, setRate] = useState(ground ? 600 : 86400);
  const chosenRate = useRef(ground);
  const speed = rates.find(([value]) => value === rate)?.[1];
  const localMoon = landed ? getHorizontalPosition('moon', new Date(time), observer) : null;
  useLayoutEffect(() => {
    onGround(landed);
    return () => onGround(false);
  }, [landed, onGround]);
  const [tour, setTour] = useState(() => !reduced && initialShot === 0);
  const [playing, setPlaying] = useState(tour);
  const [destination, setDestination] = useState(initialShot);
  const [stage, setStage] = useState(initialShot);
  const [info, setInfo] = useState(false);
  const sunCue = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (frame) {
      // During playback the renderer owns the clock. A delayed HUD render
      // must never write an older timestamp back into a moving scene.
      if (!playing) frame.time = time;
      Object.assign(frame, { ground, rate, playing, phase: phase.name, fraction: phase.fraction });
      return;
    }
    frameRef.current = {
      marker, veil, landing: ground ? 1 : 0, onLanding: setLanded, ground, rate, aimRevision: 0, sunCue, pan: { yaw: 0, pitch: 0 }, shot: initialShot, speed: 0, elapsed: 0, destination, tour,
      time, playing, onTime: setTime, phase: phase.name, fraction: phase.fraction,
      onStage(next) {
        setStage(next);
        if (next === 3) {
          setDestination(2);
          setTour(false);
        }
      },
    };
  }, [time, playing, phase, frameRef, initialShot, destination, tour, ground, rate]);
  useLayoutEffect(() => () => { frameRef.current = null; }, [frameRef]);

  function fly(view: 1 | 2 | 3, riseAzimuth?: number) {
    if (riseAzimuth === undefined) setRiseEvent(null);
    const local = view === 3;
    const to = local ? 2 : view;
    if (local && !chosenRate.current) {
      setRate(600);
      chosenRate.current = true;
    }
    if (frameRef.current) {
      frameRef.current.riseAzimuth = riseAzimuth;
      frameRef.current.riseAltitude = undefined;
      frameRef.current.hold = 0;
      frameRef.current.pan = { yaw: 0, pitch: 0 };
      frameRef.current.aimRevision++;
    }
    if (!tour && ground === local && destination === to) return;
    setGround(local);
    const descend = local && !reduced && frameRef.current && frameRef.current.shot < 1.55;
    setLanded(local && !descend);
    setTour(false);
    setDestination(to);
    setInfo(false);
    const frame = frameRef.current;
    if (frame) {
      frame.tour = false;
      frame.ground = local;
      frame.destination = descend ? 1 : to;
      if (landed && view === 1) frame.shot = 1;
      if (descend) {
        frame.speed = 0;
      } else if (reduced || local || view === 2) {
        frame.landing = local ? 1 : 0;
        if (reduced || local || ground) { frame.shot = to; frame.speed = 0; }
      }
    }
  }
  // Hiding controls unmounts the focused button. Keep shortcuts active even
  // if focus temporarily falls back to the document during that transition.
  const handleFlightKey = useEffectEvent((e: KeyboardEvent) => {
    if (!dialog.current?.open || e.defaultPrevented || e.isComposing ||
        e.metaKey || e.ctrlKey || e.altKey || optionsMenu.current?.matches(':popover-open') || timeMenu.current?.matches(':popover-open')) return;
    const toOrbit = e.key === 'ArrowUp' || e.key === '+' || e.key === '=' || e.code === 'NumpadAdd';
    if (!toOrbit && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) fly(toOrbit ? 1 : 2);
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) { handleFlightKey(event); }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  function go(t: number) {
    setRiseEvent(null);
    if (!Number.isFinite(t) || t < Date.parse('0001-01-01T00:00:00Z') || t >= Date.parse('+010000-01-01T00:00:00Z')) return;
    if (frameRef.current) Object.assign(frameRef.current, { time: t, remainderMs: 0, riseAltitude: undefined, riseAzimuth: undefined });
    if (ground && frameRef.current) {
      frameRef.current.pan = { yaw: 0, pitch: 0 };
      frameRef.current.aimRevision++;
    }
    setPlaying(false);
    setAnswer('');
    setShare('');
    setTime(t);
  }

  function watchMoonrise() {
    const rise = nextMoonrise(new Date(time), observer);
    if (!rise) {
      setShare('No moonrise found here in the next 32 days.');
      return;
    }
    const bearing = getHorizontalPosition('moon', rise, observer);
    // Hold the wide shot briefly, then arrive 35 minutes before moonrise.
    const approach = !ground && !reduced && (frameRef.current?.shot ?? 2) < 1.55;
    const lead = approach ? 80 : 35;
    go(rise.getTime() - lead * 60000);
    chosenRate.current = true;
    setRate(600);
    setPlaying(true);
    fly(3, bearing.azimuth);
    if (frameRef.current) frameRef.current.riseAltitude = bearing.altitude;
    setRiseEvent({ time: rise.getTime(), site: observer });
    if (approach && frameRef.current) frameRef.current.hold = 1.5;
  }

  const startRise = useEffectEvent(watchMoonrise);
  const started = useRef(false);
  useEffect(() => {
    if (!started.current && location.hash.endsWith('/rise') && !reduced) {
      started.current = true;
      startRise();
    }
  }, [reduced]);

  function replay() {
    setLanded(false);
    setRiseEvent(null);
    setGround(false);
    setInfo(false);
    setStage(0);
    setDestination(0);
    setTour(true);
    if (frameRef.current) Object.assign(frameRef.current, { landing: 0, riseAltitude: undefined, riseAzimuth: undefined, pan: { yaw: 0, pitch: 0 }, shot: 0, elapsed: 0, speed: 0, destination: 0, tour: true });
  }
  const orbit = destination === 1;
  const surface = !ground && destination === 2;
  useEffect(() => {
    if (share !== 'Link copied') return;
    const timer = setTimeout(() => setShare(''), 2000);
    return () => clearTimeout(timer);
  }, [share]);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.focus();
    return () => element.close();
  }, []);

  // Keep address-bar shares reproducible when paused. Avoid rewriting
  // browser history on every animation frame or pointer move.
  useEffect(() => {
    if (playing || tour) return;
    const id = window.setTimeout(() => {
      const url = new URL(location.href);
      url.hash = moonHash(time, orbit, surface, ground);
      history.replaceState(history.state, '', url);
    }, 180);
    return () => clearTimeout(id);
  }, [playing, time, orbit, surface, tour, ground]);

  function predict(bigger: boolean) {
    const next = time + 3 * DAY;
    const future = phaseAt(next).fraction;
    go(next);
    const result = bigger === (future > phase.fraction) ? 'You got it!' : 'Look again.';
    setAnswer(`${result} Three days later, we see ${future > phase.fraction ? 'more' : 'less'} of the sunlit half. The bright part went from ${(phase.fraction*100).toFixed(1)}% to ${(future*100).toFixed(1)}% of the disk.`);
  }

  async function copy(view: 0 | 1 | 2 | 3 | 4) {
    optionsMenu.current?.hidePopover();
    const url = location.origin + '/' + (view === 4
      ? moonHash(riseTime ? riseTime - 80 * 60000 : time) + '/rise'
      : moonHash(time, view === 1, view === 2, view === 3));
    try {
      await navigator.clipboard.writeText(url);
      setShare('Link copied');
    } catch {
      setShare(url);
    }
  }

  const lastSite = useRef(observer);
  useLayoutEffect(() => {
    if (observer !== lastSite.current && frameRef.current) {
      lastSite.current = observer;
      frameRef.current.riseAzimuth = undefined;
      frameRef.current.riseAltitude = undefined;
      frameRef.current.pan = { yaw: 0, pitch: 0 };
    }
  }, [observer, frameRef]);

  function jumpToMoon() {
    const next = nextHighMoon(new Date(time), observer);
    if (next) go(next.getTime());
    else setShare('No upward crossing of 10° in the next 30 days.');
  }

  function togglePlayback() {
    if (playing && frameRef.current) setTime(frameRef.current.time);
    setAnswer('');
    setShare('');
    setPlaying(!playing);
  }

  const date = calendar.format(time) + (rate === 1 ? new Date(time).toISOString().slice(16,19) : '') + ' UTC';
  function dismiss() {
    if (clean) setClean(false);
    else if (info) setInfo(false);
    else onClose();
  }
  const progress = (time-cycle.start)/(cycle.end-cycle.start);
  const stops = [cycle.start,cycle.first,cycle.full,cycle.last,cycle.end];
  const labels = ['New Moon','First quarter','Full Moon','Last quarter','Next new Moon'];
  return (
    <dialog ref={dialog} className={`lunar${clean ? ' lunar--clean' : ''}`} aria-label="Moon phases"
      onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'Escape' && (optionsMenu.current?.matches(':popover-open') || timeMenu.current?.matches(':popover-open'))) return;
        if (e.key === 'Escape') { e.preventDefault(); dismiss(); }
        else if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); togglePlayback(); }
      }} onCancel={e => { e.preventDefault(); onClose(); }}>
      <div className="lunar__drag" aria-hidden="true"
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          if (info) { setInfo(false); return; }
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
        }}
        onPointerMove={e => {
          const last = drag.current, frame = frameRef.current;
          if (!last || last.id !== e.pointerId || !frame) return;
          const dx = e.clientX - last.x, dy = e.clientY - last.y;
          if (!last.moved && Math.hypot(dx, dy) < 4) return;
          const sky = frame.shot >= 1.55;
          if (frame.tour) fly(sky ? 2 : 1);
          panBy(frame.pan, dx, dy, e.currentTarget.clientWidth, e.currentTarget.clientHeight, sky);
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: true };
        }}
        onPointerUp={e => {
          if (drag.current?.id !== e.pointerId) return;
          if (clean && !drag.current.moved) setClean(false);
          drag.current = null;
        }}
        onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) drag.current = null; }} />
      <div className="lunar__veil" ref={veil} />
      {!landed && <button ref={marker} className="lunar__pin" title={'Fly to ' + siteName}
        aria-label={'Fly to ' + siteName} onClick={() => fly(3)}><span>{siteName === 'Greenwich' ? siteName : 'Your site'}</span></button>}
      {!clean && !ground && <span ref={sunCue} className="lunar__sun-cue" aria-hidden="true">
        <svg width="36" height="36" viewBox="-18 -18 36 36" fill="currentColor">
          <circle r="4.5" />
          <path d="M0 -7v-2M0 7v2M7 0h2M-7 0h-2M5 5l1.5 1.5M-5 -5l-1.5 -1.5M5 -5l1.5 -1.5M-5 5l-1.5 1.5M12 -4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>}
      {!clean && <header>
        <button className="lunar__back" onClick={onClose} aria-label="Close Moon phases">
          <Icon path="M14 5l-7 7 7 7" />Moon phases
        </button>
        <div className="lunar__actions">
          <button className="lunar__clock" aria-label="Time controls" popoverTarget="lunar-time">
            <time dateTime={new Date(time).toISOString()}>{date}</time>
            <span>{speed}</span>
          </button>
          {onStopVoice && <button onClick={onStopVoice}>End voice</button>}
          <button title="More options" aria-label="More options" popoverTarget="lunar-options">
            <Icon path="M4 12h1M11.5 12h1M19 12h1" />
          </button>
        </div>
        <div id="lunar-time" ref={timeMenu} popover="auto">
          <div className="lunar__date">
            <input type="datetime-local" aria-label="Date and time in UTC" min="0001-01-01T00:00" max="9999-12-31T23:59" step="60"
              value={new Date(time).toISOString().slice(0,16)}
              onFocus={() => setPlaying(false)}
              onChange={e => { if (e.target.value) go(Date.parse(e.target.value + 'Z')); }} />
            <span>UTC</span>
            <button onClick={() => { go(Date.now()); setRate(1); chosenRate.current = true; setPlaying(true); }}>Now</button>
          </div>
          <div className="lunar__rates" role="group" aria-label="Time speed">
            {rates.map(([value,label]) => <button key={value} aria-pressed={value === rate}
              onClick={() => { chosenRate.current = true; setRate(value); setPlaying(true); timeMenu.current?.hidePopover(); }}>{label}</button>)}
          </div>
          <div className="lunar__track">
            <div className="lunar__rail"><div style={{width: progress*100+'%'}} /></div>
            <input type="range" min={cycle.start} max={cycle.end} value={time} step="any"
              aria-label="Lunar cycle" aria-valuetext={phase.name + ', ' + Math.round(phase.fraction*100) + '% illuminated' + ', ' + date} onChange={e => go(Math.round(+e.target.value))} />
            {stops.map((t,i) => <button key={i} className="lunar__stop" style={{left: (t-cycle.start)/(cycle.end-cycle.start)*100+'%'}}
              onClick={() => go(t)} title={labels[i]} aria-label={labels[i]}>
              <svg viewBox="0 0 20 20" width="18" height="18">
                <circle cx="10" cy="10" r="8" fill={i===2 ? 'currentColor' : '#192030'} stroke="currentColor" />
                {(i===1 || i===3) && <path d={i===1 ? 'M10 2a8 8 0 0 1 0 16Z' : 'M10 2a8 8 0 0 0 0 16Z'} fill="currentColor"/>}
              </svg>
            </button>)}
          </div>
          <ObserverPicker />
        </div>
        <div id="lunar-options" ref={optionsMenu} popover="auto">
          <button onClick={() => { optionsMenu.current?.hidePopover(); watchMoonrise(); }}>☾ Watch moonrise</button>
          {localMoon && localMoon.altitude <= 0 && <button onClick={() => { optionsMenu.current?.hidePopover(); jumpToMoon(); }}>Jump to 10° above horizon</button>}
          {!reduced && <button onClick={() => { optionsMenu.current?.hidePopover(); replay(); }}>
            <Icon path="M3 4v6h6M3 10a9 9 0 1 1 2 8" />Replay flight
          </button>}
          {!onStopVoice && <button onClick={() => onSky(time)}>
            <Icon path="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z" />See in Sky
          </button>}
          <details>
            <summary><Icon path="M12 15V3m-5 5 5-5 5 5M6 11H4v10h16V11h-2" />Copy link</summary>
            <button onClick={() => copy(0)}>Copy full flight</button>
            <button onClick={() => copy(1)}>Copy orbital view</button>
            <button onClick={() => copy(2)}>Copy Moon-locked view</button>
            <button onClick={() => copy(3)}>Copy Earth view</button>
            <button onClick={() => copy(4)}>Copy moonrise flight</button>
          </details>
          <button onClick={() => { optionsMenu.current?.hidePopover(); setClean(true); setInfo(false); dialog.current?.focus(); }}>
            <Icon path="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5" />Hide controls
          </button>
          <button onClick={() => { optionsMenu.current?.hidePopover(); setPlaying(false); setInfo(true); }}>
            <Icon path="M12 8h.01M12 11v5M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0" />About Moon phases
          </button>
        </div>
      </header>}
      {!clean && !ground && (orbit || (tour && stage === 1)) && <div className="lunar__local">
        <button aria-label="Watch moonrise" onClick={watchMoonrise} title={'Next moonrise at ' + siteName}>☾ Watch moonrise</button>
      </div>}
      {!clean && landed && localMoon && <div className="lunar__local">
        {localMoon.altitude <= 0
          ? riseTime && time < riseTime + 10 * 60000 ? <span>{siteName} · Moonrise {new Date(riseTime).toISOString().slice(11,16)} UTC</span>
            : <button onClick={watchMoonrise}>Below horizon · Watch moonrise</button>
          : <button onClick={() => fly(3)} title="Recenter on Moon">☾ {Math.round(localMoon.altitude)}° {compassPoint(localMoon.azimuth)} · Find Moon</button>}
      </div>}
      {!clean && <div className="lunar__views">
        <button className="lunar__play" title={playing ? 'Pause' : 'Play · ' + speed} aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlayback}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d={playing ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2v16l13-8Z'} /></svg>
        </button>
        <button title="Above orbit (↑ or +)" aria-keyshortcuts="ArrowUp Plus =" aria-pressed={tour ? stage === 1 : orbit} onClick={() => fly(1)}>Orbit</button>
        <button title="Moon locked (↓)" aria-keyshortcuts="ArrowDown" aria-pressed={tour ? stage === 2 : surface} onClick={() => fly(2)}>Moon locked</button>
        <button aria-pressed={ground} onClick={() => fly(3)}>From Earth</button>
      </div>}
      {info && <aside>
        <button aria-label="Close explanation" onClick={() => setInfo(false)}>×</button>
        <h2>Why does the Moon change shape?</h2>
        <p>The Sun lights half the Moon. Follow the sunlight from above, then fly down to see the same Moon from Earth. Drag to look around. Select the current view again to recenter. Open the clock to change the date, speed or observing site.</p>
        <p role="status">{answer || 'In three days, will the bright part look bigger or smaller?'}</p>
        {answer ? <button onClick={() => go(time-3*DAY)}>Try again</button> : <>
          <button onClick={() => predict(true)}>Bigger</button><button onClick={() => predict(false)}>Smaller</button>
        </>}
        <small>Moon locked follows the Moon. From Earth holds a fixed direction at your Sky location. The enlarged Moon is aligned by its upper edge at the illustrative horizon and the Orrery compresses distances. Eclipses are omitted. Maps adapted from <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</small>
      </aside>}
      {!clean && share && <div role="status" className="lunar__notice">{share.startsWith('http')
        ? <input aria-label="Scene link" readOnly value={share} onFocus={e => e.target.select()} /> : share}</div>}
    </dialog>
  );
}

function Icon({ path }: { path: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}
