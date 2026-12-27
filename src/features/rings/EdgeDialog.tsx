import { shadowCredit, shadowSource } from './ringSun';
import { rainBrief, rainSource } from './rain';
import { orbitComparison, breakupBrief, breakupLabel, minutes, type Breakup } from './breakup';
import { useEffect, useRef, useState } from 'react';
import { icons } from '../pilot/icons';
import { ringFrames } from '../../data/ringBands';
import { traceLabel, traceBrief, traceSource, waveLabel, waveReturn, panSource, panBrief, ringPhotos, panPhotoLabel, panReturn, plateReading } from './pan';
import { iceSource, compareBrief, contactSource } from './contact';
import { edgeBrief, type RingVisit } from './edge';
import './edge.css';

function Scrubber({ study }: { study: Breakup }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      if (ref.current) ref.current.value = String(study.time);
      if (!study.paused) id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [study, study.paused, study.time]);
  return (
    <input
      ref={ref}
      type="range"
      min={0}
      max={minutes}
      step={0.1}
      defaultValue={study.time}
      aria-label="Simulated minutes"
      onInput={(e) => study.seek(e.currentTarget.valueAsNumber)}
    />
  );
}

export function EdgeDialog({
  view,
  back,
  voice,
  talking,
  guide,
}: {
  view: RingVisit;
  back: () => void;
  voice?: () => void;
  talking: boolean;
  guide?: React.ReactNode;
}) {
  const { study, diagram } = view;
  const approaching = view.approach < 1;
  const leave = () => study?.paired ? study.showBoth(false) : (view.plate ? view.leavePlate() : view.tracing ? view.trace(false) : view.diagram ? view.setPan(false) : back());
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef(false);
  const photo = view.plate && ringPhotos[view.plate.photo];
  const dragged = useRef(false);
  const start = useRef([0, 0]);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [info, setInfo] = useState(false);

  useEffect(() => {
    const d = dialog.current!;
    let timer = 0;
    const show = () => {
      delete d.dataset.idle;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        d.dataset.idle = 'true';
      }, 3200);
    };
    const wheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest('aside')) return;
      event.preventDefault();
      event.stopPropagation();
      if(view.plate && !view.waves){view.magnifyPan(event.deltaY<0);return;}
      if (view.diagram)
        view.diagram.zoom = Math.min(3, Math.max(0.65, view.diagram.zoom * Math.exp(-event.deltaY * 0.0015)));
      else if (view.approach === 1) {
        const delta = event.deltaY * (event.deltaMode ? 0.7 : 0.022);
        view.frameIce(delta, Math.exp(-delta * .083));
      }
      show();
    };
    d.addEventListener('wheel', wheel, { passive: false });
    d.addEventListener('pointermove', show);
    d.addEventListener('pointerdown', show);
    d.addEventListener('keydown', show);

    d.showModal();
    d.focus();
    show();
    return () => {
      clearTimeout(timer);
      d.removeEventListener('wheel', wheel);
      d.removeEventListener('pointermove', show);
      d.removeEventListener('pointerdown', show);
      d.removeEventListener('keydown', show);

      d.close();
    };
  }, [view]);
  const button = (icon: keyof typeof icons, label: string, action: () => void, pressed?: boolean) => (
    <button type="button" onClick={action} aria-pressed={pressed} aria-label={label} title={label}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  const pinchStart = useRef(0);
  const span = () => {
    const [a, b] = fingers.current.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  return (
    <dialog
      ref={dialog}
      aria-label={study ? 'Ice moon experiment' : 'Inside Saturn’s rings'}
      className="ice-view"
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault();
        if (info) setInfo(false);
        else leave();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.target instanceof HTMLInputElement && e.key.startsWith('Arrow')) return;
        if (e.key === ' ' && e.target instanceof HTMLButtonElement) return;
        if (view.plate && !view.waves) {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            view.turnPhoto(e.key === 'ArrowRight' ? 1 : -1);
          }
          return;
        }
        if (e.key === ' ') {
          if (study) study.play();
          else view.command(view.paused ? 'play' : 'pause', back);
        } else if (diagram && e.key.startsWith('Arrow')) {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            diagram.yaw += e.key === 'ArrowLeft' ? 0.14 : -0.14;
          else
            diagram.tilt = Math.max(0.13, Math.min(1.56, diagram.tilt + (e.key === 'ArrowUp' ? 0.1 : -0.1)));
        } else if (!diagram && !approaching && ['+', '=', '-'].includes(e.key)) {
          const out = e.key === '-';
          view.frameIce(out ? 2 : -2, out ? 1 / 1.25 : 1.25);
        } else if (e.key === 'ArrowDown') view.command('descend', back);
        else if (e.key === 'ArrowUp') view.command('rise', back);
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
          view.angle += e.key === 'ArrowRight' ? -0.15 : 0.15;
        else return;
        e.preventDefault();
      }}
    >
      <div
        className="ice-view__sky"
        onClick={(e) => {
          if(view.plate && !view.waves){if(!dragged.current)view.magnifyPan();return;}
          if (study) {
            if (dragged.current) return;
            const hit = study.pick?.(e.clientX, e.clientY);
            if (hit) study.compare(study.paired ? hit === 'wide' : !study.wide);
            return;
          }
          if (
            diagram &&
            Math.hypot(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2) <
              innerHeight * diagram.zoom * 0.075 &&
            !dragged.current
          ) {
            if (view.rain) view.setPaths(!view.rain.visible);
            else if (view.waves) view.exploreWaves(!view.waves.high);
            else view.togglePull();
          }
        }}
        onPointerDown={(e) => {
          swipe.current = fingers.current.size === 0;
          dragged.current = fingers.current.size > 0;
          start.current = [e.clientX, e.clientY];
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          pinchStart.current = span();
        }}
        onPointerUp={(e) => {
          if (view.waves || !view.plate || !swipe.current) return;
          const dx = e.clientX - start.current[0];
          if (Math.abs(dx) > Math.max(48, 1.5 * Math.abs(e.clientY - start.current[1]))) {
            dragged.current = true;
            view.turnPhoto(dx < 0 ? 1 : -1);
          }
        }}
        onLostPointerCapture={(e) => fingers.current.delete(e.pointerId)}
        onPointerMove={(e) => {
          const p = fingers.current.get(e.pointerId);
          if (!p) return;
          const prev = span(),
            scale = 1.4 / (Math.min(innerHeight, innerWidth) * view.lens);
          if (Math.hypot(e.clientX - start.current[0], e.clientY - start.current[1]) > 5)
            dragged.current = true;
          if (view.plate && !view.waves) {
            p.x = e.clientX;
            p.y = e.clientY;
            if (prev && pinchStart.current && Math.abs(span() - pinchStart.current) > 20) {
              view.magnifyPan(span() > pinchStart.current);
              pinchStart.current = 0;
            }
            return;
          }
          if (diagram) {
            if (fingers.current.size === 1) {
              diagram.yaw += (e.clientX - p.x) * scale;
              diagram.tilt = Math.min(1.56, Math.max(0.13, diagram.tilt + (e.clientY - p.y) * scale));
            }
            p.x = e.clientX;
            p.y = e.clientY;
            if (prev) diagram.zoom = Math.max(0.65, Math.min(3, (diagram.zoom * span()) / prev));
            return;
          }
          if (fingers.current.size === 1) {
            view.angle += (e.clientX - p.x) * scale;
            view.pitch = Math.min(
              Math.PI / 2,
              Math.max(-Math.PI / 2, view.pitch + (e.clientY - p.y) * scale),
            );
          }
          p.x = e.clientX;
          p.y = e.clientY;
          if (prev && span()) view.frameIce((prev - span()) * 0.055, span() / prev);
        }}
      />
      {view.opening === 1 && guide}
      <header>
        {button('back', study?.paired ? study.pairLabel : view.waves ? waveReturn : view.plate && view.tracing ? 'Back to ice paths' : view.plate || view.tracing ? panReturn : diagram ? 'Back to ring ice' : 'Back to Saturn', leave)}
        {!view.waves && view.plate?.status === 'ready' && <span className="ice-view__caption" aria-live="polite">{photo?.title}</span>}
        {!approaching && !diagram && view.opening===1 &&
          button(view.sun.shadow?'light':'occultation',view.sun.label,()=>view.selectShadow())}
        {!diagram && !approaching && view.target === 0 && view.contactTime !== undefined &&
          button('pair', view.bounceLabel, () => view.compareBounce(), view.comparingBounce)}
        {study?.status === 'ready' && !study.paired && button('bothOrbits', study.pairLabel, () => study.showBoth())}
        {voice && button('voice', talking ? 'End conversation' : 'Talk to Stella', voice)}
        {view.opening === 1 &&
          button(
            'info',
            view.rain ? 'About ring rain' : study ? 'About the ice moon' : 'About the ring ice',
            () => setInfo(!info),
          )}
      </header>
      {info && (
        <aside>
          {view.rain ? (
            <>
              {rainBrief}
              <a href={rainSource} target="_blank" rel="noreferrer">
                NASA · Ring rain ↗
              </a>
            </>
          ) : study ? (
            <>
              {breakupBrief} We replay three hours of gravity and collisions between 603 ice blocks in twenty
              seconds. Switch between 83,000 and 215,000 km from Saturn’s center. The camera pulls back as the
              pieces spread. Gold traces a block that starts nearer Saturn and blue traces one farther away.
              The distance between their centers is measured in the simulation, even when the view is tilted.
              Choose the double arc to see both orbits. Select either pile to inspect it. {orbitComparison} Shape, lighting and scale are illustrative.
              <a href="https://science.nasa.gov/mission/cassini/faq/" target="_blank" rel="noreferrer">
                NASA · How did the rings form? ↗
              </a>
              <a href="https://ssd.jpl.nasa.gov/sats/phys_par/" target="_blank" rel="noreferrer">
                JPL · Saturn’s gravity ↗
              </a>
            </>
          ) : view.pan ? (
            <>
              {view.plate ? <>{plateReading(view.plate)} {!view.waves && photo?.credit}</> : view.tracing ? <>{traceBrief} <a href={traceSource} target="_blank" rel="noreferrer">Hedman et al. · Encke Gap dynamics ↗</a></> : <>{panBrief} Tap Pan to switch its pull off or on. Drag to tilt and rotate. Radial excursions are
              enlarged up to 19× and along-orbit distances divided by six. One second represents about 1.85
              hours. The bright grains trace the ice flow.</>}
              <a
                href={view.waves ? ringPhotos.shadows.source : photo?.source ?? panSource}
                target="_blank"
                rel="noreferrer"
              >
                Cassini · {view.waves ? ringPhotos.shadows.title : photo?.title ?? 'Pan’s wakes'} ↗
              </a>
              {(!view.plate || view.plate.photo === 'pan') && <a href="https://ssd.jpl.nasa.gov/sats/phys_par/" target="_blank" rel="noreferrer">
                JPL · Pan’s gravity ↗
              </a>}
            </>
          ) : (
            <>
              {view.comparingBounce && <p>{compareBrief}</p>}
              {edgeBrief} {shadowCredit}
              <a href={iceSource} target="_blank" rel="noreferrer">NASA · Saturn’s rings ↗</a>
              <a href={contactSource} target="_blank" rel="noreferrer">Ice collisions in microgravity ↗</a>
              <a href={shadowSource} target="_blank" rel="noreferrer">Cassini · Saturn at night ↗</a>
            </>
          )}
          <a href={ringFrames.saturn.source} target="_blank" rel="noreferrer">
            PDS · Ring dimensions ↗
          </a>
          <a href="https://science.nasa.gov/mission/cassini/faq/" target="_blank" rel="noreferrer">
            NASA · Ice particles ↗
          </a>
        </aside>
      )}
      {view.waves ? (
        <footer>{button(view.waves.high ? 'sunrise' : 'light', view.waveAction, () => view.exploreWaves(!view.waves?.high))}</footer>
      ) : view.plate ? (
        <footer>
          {view.plate.photo !== 'pan' && button('sunrise', waveLabel, () => view.exploreWaves())}
          {button('previousPhoto', ringPhotos[view.adjacentPhoto(-1)].title, () => view.turnPhoto(-1))}
          {view.plate.status === 'ready' && photo
            ? button('lens', view.plate.close ? photo.full : photo.focus, () => view.magnifyPan())
            : <span role="status">{plateReading(view.plate)}</span>}
          {button('nextPhoto', ringPhotos[view.adjacentPhoto(1)].title, () => view.turnPhoto(1))}
        </footer>
      ) : view.rain ? (
        <footer>
          {button('rain', view.rain.visible ? 'Hide the paths' : 'Show the paths', () =>
            view.setPaths(!view.rain?.visible),
          )}
          {button(view.paused ? 'play' : 'pause', view.paused ? 'Resume ring rain' : 'Pause ring rain', () =>
            view.command(view.paused ? 'resume' : 'pause', back),
          )}
        </footer>
      ) : study ? (
        <footer className="ice-study">
          {study.status === 'failed' ? (
            button('replay', 'Retry ice moon', () => study.replay())
          ) : study.status === 'loading' ? (
            <span role="status">Loading…</span>
          ) : (
            <>
              {button('pair', study.traceLabel, () => study.trace())}
              {!study.paired && button(study.wide ? 'strongPull' : 'weakPull', study.orbitLabel, () => study.compare())}
              {button(study.paused ? 'play' : 'pause', study.playLabel, () => study.play())}
              <Scrubber study={study} />
              {button('replay', 'Restart experiment', () => study.replay())}
            </>
          )}
        </footer>
      ) : (
        view.opening === 1 && (
          <footer>
            {view.pan && button('photo',panPhotoLabel,()=>view.photograph())}
            {view.pan && button('flightPath', view.tracing ? 'Hide ice paths' : traceLabel,()=>view.trace(!view.tracing),view.tracing)}
            {view.pan
              ? button('gravity', view.gravity ? 'Turn off Pan’s gravity' : 'Restore Pan’s gravity', () =>
                  view.togglePull(),
                )
              : approaching ? null : view.target===10 && !view.reduced
              ? button('replay','Replay approach',()=>view.flyIn())
              : button('up', 'Rise above the rings', () => view.command('rise', back))}
            {button(view.paused ? 'play' : 'pause', approaching ? (view.paused ? 'Resume approach' : 'Pause approach') : view.paused ? 'Resume drift' : 'Pause drift', () => {
              view.command(view.paused ? 'play' : 'pause', back);
            })}
            {view.pan
              ? button('replay', view.tracing ? 'Replay ice paths' : 'Reset view of Pan', () => {
                  if(view.tracing)view.command('replay the ice paths',back);
                  view.zoom = 1;
                  view.yaw = -0.12;
                  view.tilt = 0.75;
                })
              : approaching ? button('land','Skip approach',()=>view.command('skip approach',back))
              : view.target === 0 && view.contactTime !== undefined
                ? button('replay', 'Replay ice collision', () => view.command('replay collision', back))
              : button('land', 'Descend to ring plane', () => view.command('descend', back))}
            {!approaching && !view.pan && button('stretch', breakupLabel, () => view.openStudy())}
            {!approaching && !view.pan && button('rain', 'Show ring rain', () => view.openRain())}
            {!approaching && !view.pan && button('gravity', 'Show Pan’s wakes', () => view.setPan(true))}
          </footer>
        )
      )}
    </dialog>
  );
}
