import { meanDistanceKm, lunarGradient, tideCredit, tideLabel, tideLesson } from '../seasons/lunarTide';
import {coastCredit} from '../seasons/ringCoast';
import { ringSource } from '../seasons/earthRings';
import { JournalButton } from '../journal/access';
import {
  Passage,
  duration,
  sources as flightSources,
  evidence,
  retrograde,
  plume as tritonPlume,
  credit as passCredit,
  title as passTitle,
} from '../neptune/passage';
import { useDotNarration } from '../dot/useDotNarration';
import {
  BlueDot,
  credit as photoCredit,
  title as dotTitle,
  photoURL,
  missionURL,
  length as homeLength,
} from '../dot/model';
import { CopyView } from '../pilot/CopyView';
import { studyLink } from './studyLink';
import { earthNightMap } from '../../data/textureManifest';
import {
  Seasons,
  credit as seasonCredit,
  source as seasonsSource,
} from '../seasons/model';
import {
  Descent, balloonNote, gasSource,
  title as venusTitle,
  greenhouse,
  credit as venusCredit,
  facts,
  reference,
  venera,
  clouds,
  lengthSeconds,
  readout,
} from '../venus/descent';
import {
  Dawn,
  title as sunrise,
  start,
  end,
  credit as dawnCredit,
  explanation,
  source,
  elements,
} from '../mercury/dawn';
import { rocks, terrainSource } from '../pilot/rockyWorld';
import { useHeadsetRoom } from '../../hooks/useHeadsetRoom';
import { oceanPath } from '../ocean/link';
import { useOceanSound } from '../ocean/oceanSound';
import { oceanQuestion } from '../../journey/europaOcean';
import { Dive, sources, credit, probeNote, probeSource } from '../ocean/dive';
import { photoAction, plates, returnAction } from '../plumes/photos';
import { Plumes, limits, title, route as plumeRoute } from '../plumes/model';
import { survey, cassini, atlas } from '../plumes/flight';
import {moonRoute,shackletonTitle,shackletonStory,shackletonCredit,polarTitle, polarSource, altimeterSource, polarStory, polarCredit} from '../mercury/polar';
import { nameOf, story, footprintSource, auroraNote, compareLabel } from './footprint';
import { fieldSource, fieldNote } from './field';
import { useEffect, useRef, useState } from 'react';
import { getBodyTextureAsset, jupiterCloudMap } from '../../data/textureManifest';
import { icons } from '../pilot/icons';
import { insideTitle, illustrated, names, sections, insideSource, JupiterSection } from './jupiter';
import '../rings/edge.css';

function StudyReading({ model }: { model: Seasons | Passage }) {
  const output = useRef<HTMLElement>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      if (output.current) output.current.textContent = model.reading;
    }, 200);
    return () => clearInterval(timer);
  }, [model]);
  return <strong ref={output}>{model.reading}</strong>;
}

function StudyClock({ model }: { model: Dawn | Descent | Seasons | Passage | BlueDot }) {
  const ref = useRef<HTMLInputElement>(null);
  const read = () =>
    model instanceof BlueDot || model instanceof Passage
      ? model.elapsed
      : model instanceof Seasons
        ? model.fraction
        : model instanceof Dawn
          ? model.polar?.angle??model.day
          : model.seconds;
  const [min, max, label] =
    model instanceof BlueDot
      ? ([0, homeLength, 'Journey through A Pale Blue Dot'] as const)
      : model instanceof Passage
        ? ([0, duration, 'Encounter playback in seconds'] as const)
        : model instanceof Seasons
          ? ([0, 1, 'Fraction of the orbit'] as const)
          : model instanceof Dawn
            ? model.lunar?([-180,180,'Sun direction in degrees'] as const):model.polar?([-90,90,'Sun hour angle in degrees'] as const):([start, end, 'Earth days from perihelion'] as const)
            : ([0, lengthSeconds, 'Descent time in seconds'] as const);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      if (ref.current) ref.current.value = String(read());
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  });
  return (
    <input
      ref={ref}
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={model instanceof Seasons ? 0.0001 : 0.01}
      defaultValue={read()}
      onInput={(e) => model.seek(e.currentTarget.valueAsNumber)}
    />
  );
}

export function StudyDialog({
  model,
  back,
  voice,
  talking,
  narrating,
  showOceanLesson,
  guide,
  dive,
  fromStory,
}: {
  fromStory?: boolean;
  model: JupiterSection | Plumes | Dive | Dawn | Descent | Seasons | Passage | BlueDot;
  guide?: React.ReactNode;
  dive?: () => void;
  back: () => void;
  voice?: () => void;
  talking: boolean;
  narrating?: boolean;
  showOceanLesson?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [localNotes, setLocalNotes] = useState(false);
  const notes = model instanceof Dive ? model.notes : localNotes;
  const read = (open: boolean) => {
    if (model instanceof Dive) {
      model.showNotes(open);
    } else setLocalNotes(open);
  };
  const [cinema, setCinema] = useState(false);
  const enterCinema = () => {
    read(false);
    setCinema(true);
    dialog.current?.focus();
  };
  const fingers = useRef(new Map<number, { x: number; y: number }>()).current;
  const drag = useRef({ x: 0, y: 0, moved: false });
  const moonOffset = useRef(0);
  const distance = () => {
    const [a, b] = fingers.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  useEffect(() => {
    const d = dialog.current!;
    let timer = 0;
    const wake = () => {
      clearTimeout(timer);
      delete d.dataset.idle;
      timer = window.setTimeout(() => {
        d.dataset.idle = 'true';
      }, 3600);
    };
    const zoom = (e: WheelEvent) => {
      if ((e.target as Element).closest('aside')) return;
      e.stopPropagation();
      e.preventDefault();
      wake();
      model.magnify(model.zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0014)));
    };
    const listener = new AbortController();
    for (const event of ['pointerdown', 'pointermove', 'keydown'])
      d.addEventListener(event, wake, { signal: listener.signal });
    d.addEventListener('wheel', zoom, { passive: false, signal: listener.signal });
    d.showModal();
    d.focus();
    wake();
    return () => {
      clearTimeout(timer);
      listener.abort();
      d.close();
    };
  }, [model]);
  const button = (icon: keyof typeof icons, title: string, press: () => void) => (
    <button type="button" onClick={press} title={title} aria-label={title}
      aria-pressed={model instanceof Descent && icon === 'gasTemp' ? model.thermal : model instanceof Descent && icon === 'balloon' ? model.balloon : icon === 'earthRings' && model instanceof Seasons ? model.ringed : undefined}>
      <svg
        aria-hidden
        width="23"
        height="23"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  const plume = model instanceof Plumes ? model : undefined;
  const portrait = model instanceof BlueDot ? model : undefined;
  const listen = useDotNarration(portrait, talking);
  const flight = model instanceof Passage ? model : undefined;
  const year = model instanceof Seasons ? model : undefined;
  const returnFromView = () => {
    if (plume?.inspectingShadow) plume.inspectShadow(true);
    else if (!plume?.leavePhoto() && !year?.leaveExperiment()) back();
  };
  const dismiss = () => {
    if (cinema) setCinema(false);
    else if (notes) read(false);
    else returnFromView();
  };
  const descent = model instanceof Descent ? model : undefined;
  const dawn = model instanceof Dawn ? model : undefined;
  const sea = model instanceof Dive ? model : undefined;
  const headset = useHeadsetRoom();
  const oceanSound = useOceanSound(sea, talking || !!narrating);
  const toggle = () =>
    model instanceof BlueDot ||
    model instanceof Dawn ||
    model instanceof Passage ||
    model instanceof Descent ||
    model instanceof Seasons
      ? model.command(model.paused ? 'resume' : 'pause', back)
      : model instanceof Dive
        ? model.depth(!model.deep)
        : model instanceof Plumes
          ? model.tap()
          : model.tap('skin');
  const layer = model instanceof JupiterSection ? model.layer : undefined;
  return (
    <dialog
      className="ice-view"
      ref={dialog}
      aria-label={
        portrait
          ? dotTitle
          : flight
            ? passTitle
            : year
              ? year.lunar ? 'Lunar tides' : 'A year on ' + year.name
              : descent
                ? venusTitle
                : dawn
                  ? dawn.lunar?shackletonTitle:dawn.polar?polarTitle:sunrise
                  : sea
                    ? sea.title
                    : plume
                      ? title
                      : insideTitle
      }
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        // Repeated native dialog cancels can become non-cancelable. Step
        // through notes and nested views before the browser closes the dialog.
        if (e.key === 'Escape') {
          e.preventDefault();
          if (!e.repeat) dismiss();
          return;
        }
        if (e.target instanceof HTMLInputElement && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
        if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (!e.repeat) {
            if (cinema) setCinema(false);
            else enterCinema();
          }
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          model.drag(model.target + (e.key === 'ArrowLeft' ? -0.1 : 0.1));
          model.changed();
        } else if (e.key === '+' || e.key === '-')
          model.magnify(model.zoom * (e.key === '+' ? 1.1 : 1 / 1.1));
        else if (e.key === ' ' && e.target === dialog.current) toggle();
        else return;
        e.preventDefault();
      }}
    >
      {!cinema && !notes && guide}
      <div
        className="ice-view__sky"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, moved: fingers.size > 0 };
          if (year?.lunar) {
            const x = 2*e.clientX/innerWidth-1, y = 1-2*e.clientY/innerHeight;
            const hit = year.lunarPoint?.(x,y);
            year.draggingMoon = !fingers.size && year.pick?.(x,y)===7 && hit!==undefined;
            moonOffset.current = year.lunar - (hit ?? 0);
          }
          fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          const p = fingers.get(e.pointerId);
          if (!p) return;
          if (!drag.current.moved && Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) < 5)
            return;
          drag.current.moved = true;
          const span = distance();
          const size = Math.min(innerWidth, innerHeight);
          if (year?.draggingMoon) {
            const hit = year.lunarPoint?.(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
            if (hit!==undefined) year.moveMoon(hit+moonOffset.current);
          } else if (fingers.size === 1)
            model.drag(
              model.target + (1.85 * (e.clientX - p.x)) / size,
              model.pitch + (2.3 * (e.clientY - p.y)) / size,
            );
          p.x = e.clientX;
          p.y = e.clientY;
          if (span) model.magnify((model.zoom * distance()) / span);
        }}
        onPointerUp={(e) => {
          if (year) year.draggingMoon = false;
          if (!fingers.delete(e.pointerId)) return;
          if (drag.current.moved) {
            model.changed();
            return;
          }
          if (notes) {
            read(false);
            return;
          }
          if (model instanceof BlueDot) {
            if (cinema) setCinema(false);
            else model.step(1);
            return;
          }
          if (model instanceof Passage) {
            if (cinema) setCinema(false);
            else {
              const view = model.pick?.((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
              if (view) model.look(view);
            }
            return;
          }
          if (model instanceof Seasons && !cinema) {
            const index = model.pick?.((e.clientX * 2) / innerWidth - 1, 1 - (e.clientY * 2) / innerHeight);
            if (index !== undefined) model.select(index);
            return;
          }
          const hit =
            model instanceof Dive ||
            model instanceof Dawn ||
            model instanceof Descent ||
            model instanceof Seasons
              ? undefined
              : model.pick?.((e.clientX * 2) / innerWidth - 1, 1 - (e.clientY * 2) / innerHeight);
          if (hit === 'ice') plume?.tap();
          else if (hit === 'saturn') plume?.inspectShadow();
          else if (hit && model instanceof JupiterSection) model.tap(hit);
          else if (cinema) setCinema(false);
        }}
        onLostPointerCapture={(e) => {
          if (year) year.draggingMoon = false;
          if (fingers.delete(e.pointerId)) model.changed();
        }}
      />
      {!cinema && (
        <header>
          {button(
            'back',
            portrait
              ? 'Back to Earth'
              : flight
                ? 'Back to Neptune'
                : year
                  ? year.lunar?'Back to seasons':year.coast!==undefined?'Back to orbit':'Back to ' + year.originName
                  : descent
                    ? 'Back to Venus'
                    : dawn
                      ? dawn.lunar?'Back to the Moon':'Back to Mercury'
                      : sea
                        ? 'Back to ' + sea.name
                        : plume
                          ? plume.photo ? returnAction : plume.inspectingShadow ? 'Back to the flyover' : fromStory ? 'Back to the story' : 'Back to Enceladus'
                          : 'Back to Jupiter',
            returnFromView,
          )}
          {plume && !plume.photo && button('photo', photoAction, () => plume.photograph())}
          {plume?.photoFailed && <span role="alert">Photo unavailable</span>}
          {plume?.photo && <span className="plume-source" role="status">{plume.photo.ready ? 'Cassini · ' + plume.photo.source.id : 'Loading…'}</span>}
          {year?.world==='earth' && year.data && !year.lunar && year.coast===undefined && button('moonPair',tideLabel,()=>year.moveMoon())}
          {year?.ringed && !year.lunar && year.coast===undefined && button('land','Stand beneath the rings',()=>year.stand())}
          {year?.world==='earth' && year.data && !year.lunar && button('earthRings',year.ringLabel,()=>year.setRings(!year.ringed))}
          {sea && notes && <>
            <CopyView key={sea.link.stop} label="Copy ocean link" link={() => new URL(oceanPath(sea.link), location.origin).href} />
            {headset && button('headset', 'Open this dive in headset', () => location.assign(oceanPath(sea.link, true)))}
          </>}
          {dawn?.polar && <CopyView link={()=>new URL(dawn.lunar?moonRoute+'?site=shackleton':'/planets/mercury?dawn=1&site=prokofiev',location.origin).href}/>}
          {dawn?.polar?.failed && <span role="alert">Terrain unavailable · Preview</span>}
          {(model instanceof BlueDot || model instanceof Passage || model instanceof Seasons) &&
            model.data && <CopyView link={() => studyLink(model, location.origin)} />}
          {listen &&
            button(listen.enabled ? 'soundOff' : 'soundHigh', listen.label, () => {
              read(false);
              listen.toggle();
            })}
          {voice &&
            button(talking ? 'stop' : 'voice', talking ? 'End conversation' : 'Talk to Stella', voice)}
          {button(
            'info',
            portrait
              ? 'About A Pale Blue Dot'
              : flight
                ? 'About Voyager 2'
                : year
                  ? year.lunar?'About lunar tides':'About planetary seasons'
                  : descent
                    ? 'About Venus descent'
                    : dawn
                      ? dawn.lunar?'About Shackleton':dawn.polar?'About Prokofiev':'About the double sunrise'
                      : sea
                        ? 'About the ocean'
                        : plume
                          ? plume.photo ? 'Cassini photo notes' : 'About the plumes'
                          : 'About the cutaway',
            () => {
              if (portrait && !notes) portrait.command('pause', back);
              read(!notes);
            },
          )}
        </header>
      )}
      {!cinema && !notes && descent?.instruments && (
        <div className="venus-reading">
          <output>{readout(descent.height)}{descent.balloon && <small>{descent.gasReading} volume</small>}</output>
          {button('balloon', descent.balloonLabel, () => descent.setBalloon(!descent.balloon))}
          {descent.balloon && button('gasTemp', descent.thermalLabel, () => descent.setBalloon(true,!descent.thermal))}
          {button('atmosphere', 'Stop at Earth pressure', () => descent.stop(50.4))}
        </div>
      )}
      {portrait?.failed && <aside role="alert">{portrait.reading}</aside>}
      {flight?.failed && <aside role="alert">{flight.reading}</aside>}
      {year?.failed && <aside role="alert">{year.reading}</aside>}
      {notes && (
        <aside>
          {model instanceof BlueDot ? (
            <>
              <strong>{model.reading}</strong>
              <p>{model.line}</p>
              <p>{photoCredit}</p>
              <JournalButton target={{ chapter: { id: 'pale', index: model.chapter } }} />
              <a href={photoURL} target="_blank" rel="noreferrer">
                NASA · Photograph ↗
              </a>{' '}
              <a href={missionURL} target="_blank" rel="noreferrer">
                Voyager 1 ↗
              </a>{' '}
              <a href="https://ssd.jpl.nasa.gov/horizons/app.html" target="_blank" rel="noreferrer">
                JPL Horizons ↗
              </a>
            </>
          ) : model instanceof Passage ? (
            <>
              <strong>25 August 1989</strong>
              <p>
                <StudyReading model={model} />
              </p>
              <p>
                {evidence} The lens adjusts as Voyager flies. Tap the disk to see the route, or tap a world on
                the route to track it.
              </p>
              <p>{retrograde}</p>
              <p>{tritonPlume}</p>
              <p>
                {passCredit} Triton mosaic by NASA/JPL-Caltech/Lunar &amp; Planetary Institute (Paul Schenk).
              </p>
              <a href={flightSources.mission} target="_blank" rel="noreferrer">
                NASA · Voyager 2 ↗
              </a>{' '}
              <a href={flightSources.maps} target="_blank" rel="noreferrer">
                Triton ↗
              </a>{' '}
              <a href={flightSources.trajectory} target="_blank" rel="noreferrer">
                JPL Horizons ↗
              </a>
            </>
          ) : model instanceof Seasons ? (
            <>
              <StudyReading model={model} />
              {model.lunar ? <>
                <p>Drag the Moon along the gold line. Tap it to compare distances or tap Earth to reset.</p>
                <p>{tideLesson}</p>
                <p>{tideCredit}</p>
                <a href="https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html" target="_blank" rel="noreferrer">NOAA · Tidal forces ↗</a>
                <a href="https://science.nasa.gov/moon/by-the-numbers/" target="_blank" rel="noreferrer">NASA · Mean distance ↗</a>
                <a href="https://science.nasa.gov/svs/cgi-moon-kit/" target="_blank" rel="noreferrer">Moon · NASA SVS / LRO ↗</a>
              </> : <>
              {model.coast!==undefined && <p>{coastCredit}</p>}
              {model.ringed && model.coast===undefined && <p>{model.ringNote} <a href={ringSource} target="_blank" rel="noreferrer">NASA · Saturn ↗</a></p>}
              <p>{model.upright ? model.comparison : seasonCredit}</p></>}
              {model.world === 'earth' && <p>{earthNightMap.coverage} Illustrated cloud cover from{' '}
                <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">Solar System Scope</a>{' '}
                (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>).
              </p>}
              {!model.lunar && <><p>
                Natural spin tilt {model.data?.orbit.tilt.toFixed(1)}° · The four points mark the equinoxes and
                solstices.
              </p>
              <a href={seasonsSource} target="_blank" rel="noreferrer">
                NASA · Seasons ↗
              </a></>}
            </>
          ) : model instanceof Descent ? (
            <>
              <strong>{venusTitle}</strong>
              <p>
                {model.stage} · {readout(model.height)}
              </p>
              <p>
                At about 50 km, air pressure is close to Earth’s at sea level. The clouds contain sulfuric
                acid. At the bottom the pressure rises to about 90 times Earth’s.
              </p>
              {model.balloon && <>
                <p>{balloonNote}</p>
                <a href={gasSource} target="_blank" rel="noreferrer">NASA · Ideal gas law ↗</a>
              </>}
              <p>{greenhouse}</p>
              <p>
                On the surface, select the arrows to trace heat. Red pulses rise from the ground. Amber pulses
                represent energy the air emits in different directions. Paths and speeds are symbolic.
              </p>
              <p>
                {terrainSource('venus')} {venusCredit}
              </p>
              <a href={facts} target="_blank" rel="noreferrer">
                NASA · Atmosphere ↗
              </a>
              <a href={clouds} target="_blank" rel="noreferrer">
                ESA · Cloud decks ↗
              </a>
              <a href={reference} target="_blank" rel="noreferrer">
                NASA · Pressure near 50 km ↗
              </a>
              <a href={venera} target="_blank" rel="noreferrer">
                NASA · Venera panoramas ↗
              </a>
              <a href={rocks.venus.url} target="_blank" rel="noreferrer">
                USGS · Magellan relief ↗
              </a>
              <p>
                Approximate profile from Lodders &amp; Fegley, The Planetary Scientist’s Companion, table 5.3.
              </p>
            </>
          ) : model instanceof Dawn && model.lunar ? (
            <>
              <strong>Shackleton · Moon</strong>
              <p>{shackletonStory}</p>
              <p>{shackletonCredit}</p>
              <a href="https://science.nasa.gov/svs/visualizing-shackleton-crater/" target="_blank" rel="noreferrer">NASA · Shackleton ↗</a>
              <a href="https://imbrium.mit.edu/DATA/LOLA_GDR/POLAR/IMG/LDEM_85S_40M.LBL" target="_blank" rel="noreferrer">LOLA · Lunar terrain ↗</a>
            </>
          ) : model instanceof Dawn && model.polar ? (
            <>
              <strong>Prokofiev · Mercury</strong>
              {model.polar.failed && <p role="alert">Terrain unavailable. Showing the preview.</p>}
              <p>{polarStory}</p>
              <p>Drag the slider from sunrise to sunset. The Sun sweeps at a constant rate, with noon in the middle.</p>
              <p>{polarCredit}</p>
              <a href={polarSource} target="_blank" rel="noreferrer">NASA · Evidence for ice ↗</a>
              <a href={altimeterSource} target="_blank" rel="noreferrer">MESSENGER · Polar terrain ↗</a>
            </>
          ) : model instanceof Dawn ? (
            <>
              <strong>{sunrise}</strong>
              <p>{explanation}</p>
              <p>
                {model.circular ? 'Circular orbit experiment.' : 'Elliptical orbit.'} The slider spans 20
                Earth days in 32 seconds. Drag it to pause at any point. Pinch or scroll to change the lens.
              </p>
              <p>
                {terrainSource('mercury')} {dawnCredit}
              </p>
              <a href={source} target="_blank" rel="noreferrer">
                NASA · Mercury’s day ↗
              </a>
              <a href={elements} target="_blank" rel="noreferrer">
                JPL · Orbital elements ↗
              </a>
              <a href={rocks.mercury.url} target="_blank" rel="noreferrer">
                USGS · MESSENGER terrain ↗
              </a>
            </>
          ) : model instanceof Dive ? (
            <>
              <strong>{model.title}</strong>
              <p>{model.evidence}</p>
              {model.body === 'europa' && showOceanLesson && (
                <button className="ocean-question" type="button" onClick={showOceanLesson}>
                  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d={icons.tidal} />
                  </svg>
                  {oceanQuestion}
                </button>
              )}
              {model.body === 'europa' && <>
                <button className="ocean-question" type="button" onClick={() => model.showProbe()}>
                  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d={icons.land} />
                  </svg>
                  {model.probeStage === 'hidden' ? 'Watch a cryobot break through' : 'Show the cryobot again'}
                </button>
                <p>{probeNote}</p>
                <a href={probeSource} target="_blank" rel="noreferrer">NASA · Cryobot concept ↗</a>
              </>}
              <p>{credit}</p>
              <a href={sources[model.body]} target="_blank" rel="noreferrer">
                NASA · Ocean evidence ↗
              </a>
            </>
          ) : plume?.photo ? (
            <>
              <strong>{plume.photo.source.label}</strong>
              <p>{plume.photo.source.note}</p>
              <p>The two views are separate observations. Tap the image to inspect the jets.</p>
              <a href={plume.photo.source.source} target="_blank" rel="noreferrer">
                Cassini · {plume.photo.source.id} ↗
              </a>
              <small>{plume.photo.source.credit}</small>
            </>
          ) : model instanceof Plumes ? (
            <>
              <strong>{title}</strong>
              <p>{model.note}</p>
              {limits}
              <p>
                Drag to turn. Tap Enceladus to see the fractures. During the 32-second flyover, tap Saturn
                to inspect the shadows. Tap it again to return.
                Jet motion runs at 180× and the two test grains at 240×.
              </p>
              <a href={cassini} target="_blank" rel="noreferrer">
                Cassini · Enceladus and the E ring ↗
              </a>
              {plume?.view === 'pass' && (
                <a href="https://science.nasa.gov/photojournal/narrow-band/" target="_blank" rel="noreferrer">
                  Cassini · Ring shadows near equinox ↗
                </a>
              )}
              <a href={survey} target="_blank" rel="noreferrer">
                Jet locations · PIA17188 ↗
              </a>
              <a href={atlas} target="_blank" rel="noreferrer">
                {model.mapped ? 'Polar mosaic · PIA14940' : 'Polar map unavailable · PIA14940'} ↗
              </a>
              <small>
                NASA/JPL-Caltech/Space Science Institute · Global map with Lunar and Planetary Institute
              </small>
            </>
          ) : (
            <>
              {model.trace ? <>
                {model.comparing ? <><strong>Jupiter’s auroral footprints</strong><p>{auroraNote}</p></> : <>
                <strong>{nameOf(model.trace)} · Auroral footprint</strong>
                <p>{story(model.trace)}</p>
                <a href={getBodyTextureAsset(model.trace)?.provenance.sourceUrl} target="_blank" rel="noreferrer">{nameOf(model.trace)} · Surface map ↗</a></>}
                <a href={footprintSource} target="_blank" rel="noreferrer">NASA · Hubble ultraviolet image ↗</a>
              </> : <>
              <strong>{layer ? names[layer] : insideTitle}</strong>
              <p>
                {layer
                  ? sections[layer]
                  : sections.clouds +
                    ' Drag sideways to open or close Jupiter. Select a region inside to explore it.'}
              </p>
              {layer === 'metal' && <p>{fieldNote}</p>}
              {illustrated}
              {layer === 'metal' && (
                <a href={fieldSource} target="_blank" rel="noreferrer">
                  NASA · Dipole tilt ↗
                </a>
              )}
              <a href={insideSource} target="_blank" rel="noreferrer">
                NASA · Jupiter’s structure ↗
              </a>
              </>}
              {model.map.startsWith('Hubble') ? (
                <a href={jupiterCloudMap.provenance.sourceUrl} target="_blank" rel="noreferrer">
                  Clouds · Hubble OPAL 2019 ↗<br />
                  <small>Illustrated polar fill from nearby cloud bands.</small><br />
                  <small>{jupiterCloudMap.provenance.credit}</small>
                </a>
              ) : (
                <p>{model.map}</p>
              )}
            </>
          )}
          <p>For a clear view, press C or use cinema mode. Tap empty space to return.</p>
          <footer style={{ position: 'static', transform: 'none' }}>
            {button('cinema', 'Cinema mode', enterCinema)}
          </footer>
        </aside>
      )}
      {!cinema && (
        <footer data-year={year ? true : undefined} className={portrait || flight || year || dawn || descent ? 'ice-study' : undefined}>
          {model instanceof BlueDot ? (
            <>
              {button('back', 'Previous stop', () => model.step(-1))}
              <StudyClock model={model} />
              {button('nextStop', 'Next stop', () => model.step(1))}
              {model.chapter === 7
                ? button('lineup', model.ruler ? 'Restore size' : 'Show true scale', () => model.compare())
                : button('photo', 'Original photograph', () => model.command('back to the photo', back))}
            </>
          ) : model instanceof Passage ? (
            <>
              {button(
                model.view === 'system' ? 'fly' : 'ellipseOrbit',
                model.view === 'system' ? 'Ride with Voyager' : 'Whole path',
                () => (model.view === 'system' ? model.ride() : model.look('system')),
              )}
              <StudyClock model={model} />
              {button('lens', model.other === 'triton' ? 'Look at Triton' : 'Look at Neptune', () =>
                model.look(model.other),
              )}
              {button(
                'brightest',
                model.nextPass === 'neptune' ? 'Closest to Neptune' : 'Closest to Triton',
                () => model.visit(model.nextPass),
              )}
            </>
          ) : model instanceof Seasons ? (
            model.lunar ? <>
              <span className="lunar-tide-reading" aria-hidden="true">
                {(meanDistanceKm / 100 * model.lunar).toLocaleString('en-US')} km
                <b>{Number(lunarGradient(model.lunar).toPrecision(3))}× tidal pull</b>
              </span>
              {button('back','Move the Moon closer',()=>model.moveMoon(50))}
              <input type="range" aria-label="Moon distance in percent of average" min={50} max={150}
                value={model.lunar} aria-valuetext={model.reading} onChange={e=>model.moveMoon(e.currentTarget.valueAsNumber)} />
              {button('nextStop','Move the Moon farther away',()=>model.moveMoon(150))}
              {button('replay','Restore mean distance',()=>model.moveMoon())}
            </> : <>
              {button('light', model.upright ? 'Next reference date' : 'Next season', () => model.step(1))}
              <StudyClock model={model} />
              {model.coast!==undefined ? <>
                {button('back','Previous latitude',()=>model.shiftLatitude(-1))}
                {button('nextStop','Next latitude',()=>model.shiftLatitude(1))}
              </> : <>
              {button('lens', model.close ? 'Whole orbit' : 'Follow planet', () => model.toggle())}
              {button(model.upright ? 'tilted' : 'upright', model.tiltLabel, () => model.setUpright(!model.upright))}
              {button('lineup', 'Compare ' + model.nextName, () => model.compare(model.next))}
              </>}
            </>
          ) : model instanceof Descent ? (
            <>
              {button('replay', 'Replay descent', () => model.replay())}
              <StudyClock model={model} />
              {button('pressure', model.instruments ? 'Hide instruments' : 'Show instruments', () =>
                model.command(model.instruments ? 'Hide instruments' : 'Show instruments', back),
              )}
              {model.height === 0
                ? button('infrared', model.heat ? 'Hide infrared paths' : 'Show the greenhouse effect', () =>
                    model.setHeat(!model.heat),
                  )
                : button('land', 'Land on Venus', () => model.stop(0))}
            </>
          ) : model instanceof Dawn ? (
            <>
              {model.polar?<>
                {button('replay','Replay polar day',()=>model.replay())}
                <StudyClock model={model}/>
                {button(model.lunar?'moonShadow':'iceCrystal',model.polar.toggleLabel,()=>model.command(model.polar!.toggleLabel,back))}
                {model.lunar&&button(model.polar.interval?'previousPhoto':'sunrise',model.polar.comparisonLabel,()=>model.command(model.polar!.comparisonLabel,back))}
                {!model.lunar&&button('sunrise',sunrise,()=>model.changeSite(false))}
              </>:<>
              {button('iceCrystal',polarTitle,()=>model.changeSite(true))}
              {button('replay', 'Replay sunrise', () => model.replay())}
              <StudyClock model={model} />
              {button('sunrise', 'Center the Sun', () => model.center())}
              {button(
                model.circular ? 'ellipseOrbit' : 'circleOrbit',
                model.circular ? 'Restore elliptical orbit' : 'Try a circular orbit',
                () => model.compare(),
              )}
              </>}
            </>
          ) : model instanceof Dive ? (
            <>
              {button(
                model.deep ? 'up' : 'land',
                model.deep ? 'Ascend to the ice' : 'Descend to the seafloor',
                toggle,
              )}
              {button('light', model.light ? 'Turn off the lamp' : 'Turn on the lamp', () =>
                model.command(model.light ? 'turn off the lamp' : 'turn on the lamp', back),
              )}
              {button(oceanSound.icon, oceanSound.label, oceanSound.cycle)}
            </>
          ) : plume?.photo ? (
            <>
              {plume.photo.ready && <CopyView key={plume.photo.exposure} label="Copy Cassini photo link"
                link={()=>new URL(plumeRoute+'?plumes=1&cassini='+plume.photo!.source.id, location.origin).href}/>}
              {plume.photo.ready && button('lens', plume.photo.detailLabel, () => plume.tap())}
              {button('photo', plates[plume.photo.other].label, () => plume.photograph(plume.photo!.other))}
            </>
          ) : model instanceof Plumes ? (
            <>
              {button(
                model.view === 'limb' ? 'lens' : 'up',
                model.view === 'limb' ? 'See tiger stripes' : 'Whole Enceladus',
                toggle,
              )}
              {button('fly', model.view === 'pass' ? 'Replay flyover' : 'Fly through the plumes', () =>
                model.go('pass'),
              )}
              {dive && button('land', 'Dive under the ice', dive)}
              {button('plume', model.compare ? 'Hide paths' : 'Compare ice grains', () => model.toggle())}
            </>
          ) : (
            <>
              {model.trace ? <>
                {button('lineup',model.comparing ? 'Trace '+nameOf(model.trace)+' alone' : compareLabel,()=>model.traceMoon(model.comparing?model.trace!:'all'))}
                {!model.comparing && <>
                {button('previousPhoto','Trace '+nameOf(model.neighbor(-1)),()=>model.traceMoon(model.neighbor(-1)))}
                {button('nextPhoto','Trace '+nameOf(model.neighbor(1)),()=>model.traceMoon(model.neighbor(1)))}
                </>}
                {button('dipole','Show magnetic field',()=>model.show('metal'))}
              </> : <>
              {layer==='metal' && button('footprint','Trace Io’s footprint',()=>model.traceMoon('io'))}
              {button('dipole', layer === 'metal' ? 'Hide magnetic field' : 'Show magnetic field', () =>
                model.tap('metal'),
              )}
              {button('interior', model.target < 0.2 ? 'Open Jupiter' : 'Close cutaway', toggle)}
              </>}
            </>
          )}
          {!plume?.photo && button(model.paused ? 'play' : 'pause', model.paused ? 'Resume motion' : 'Pause motion', () =>
            model.command(model.paused ? 'resume' : 'pause', back),
          )}
        </footer>
      )}
    </dialog>
  );
}
