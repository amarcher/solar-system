import { surveyStop } from '../features/dragonfly/surveyLink';
import { readDiameterLink } from '../voice/diameterPair';
import { useFrameResize } from '../components/scene/useFrameResize';
import { useFramePace } from './useFramePace';
import { moonView } from './moonView';
import { skyNames } from '../features/pilot/galileanSky';
import { useCoast } from '../features/pilot/useCoast';
import { linkedViewSearch } from '../utils/sharedView';
import { installedView } from './installedView';
import { source as grainSource } from '../features/curiosity/mars';
import { titanView } from './titanView';
import { jupiterLesson } from './jupiterLesson';
import { JupiterCredit } from '../components/detail/JupiterCredit';
import { EarthCredit } from '../components/detail/EarthCredit';
import { IoHeatCredit } from '../features/pilot/IoHeatCredit';
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ControllerGrip } from './ControllerGrip';
import { XR, DefaultXRController, createXRStore, useXRSessionModeSupported } from '@react-three/xr';
import { ACESFilmicToneMapping } from 'three';
import { ArScene, type WebReturn } from './ArScene';
import { Launching, SceneFailure } from './Launching';
import { readChapter } from '../journey/chapterLink';
import { linkedJourney, routes } from '../journey/routes';
import { linkedOcean } from '../features/ocean/link';
import { linkedBodyId, linkedStudy } from './arLink';
import { finishLaunch, retryOnFirstFrame, subscribeLaunch, fromAppShell, givenWay, launchUnderWay, linkedPath, note, openedAsApp, readLaunchLog, showingLaunchLog, takeLaunchSession } from './launch';
import { createSceneStatus } from './sceneStatus';
import { allowMicrophone, useArStella, type ArControls } from './useArStella';
import './ArApp.css';

// Development on a desktop: Chrome ships a WebXR API with no headset behind
// it, and the bundled Quest emulator refuses to install over it. Hiding the
// empty API lets the emulator take its place. Real headsets are left alone.
if (import.meta.env.DEV && !/OculusBrowser|Quest|VisionOS/i.test(navigator.userAgent)) {
  Object.defineProperty(navigator, 'xr', { value: undefined, configurable: true, writable: true });
}

/**
 * Only what the experience uses is requested. Room scanning features are left
 * off so the headset does not ask for access to the room layout.
 */
// Pointing is a plain ray from the hand or controller, with the scene's own
// aiming dot. The library's touch and grab pointers and its dot are measured
// in scene units, so under a zoomed view they come out far too big or small,
// and its minimum ray distance grows until nearby buttons stop responding.
// Use the same hit as the controller cursor. Keep the ray available for
// aiming and dragging without drawing through empty sky between gestures.
const ray = {
  minDistance: 0,
  cursorModel: false,
  rayModel: {
    maxLength: 1,
    size: 0.003,
    opacity: (pointer: { getIntersection(): { object: { isVoidObject?: boolean } } | undefined; getButtonsDown(): ReadonlySet<number> }) => {
      if (pointer.getButtonsDown().size) return .45;
      const hit = pointer.getIntersection();
      return hit && !hit.object.isVoidObject ? .32 : 0;
    },
  },
} as const;

function Controller() {
  return (
    <>
      <DefaultXRController model={false} grabPointer={false} teleportPointer={false} rayPointer={ray} />
      <Suspense fallback={null}><ControllerGrip /></Suspense>
    </>
  );
}

const store = createXRStore({
  baseAssetPath: new URL('/xr-input/', location.origin).href,
  offerSession: false,
  // The launch code answers the headset's own offer of a session, once, for mixed reality only.
  enterGrantedSession: false,
  // Passthrough already shows the viewer's real hands.
  hand: { model: false, grabPointer: false, touchPointer: false, teleportPointer: false, rayPointer: ray },
  controller: Controller,
  anchors: false,
  hitTest: false,
  planeDetection: false,
  meshDetection: false,
  depthSensing: false,
  domOverlay: false,
  bodyTracking: false,
});

const inSession = () => store.getState().session != null;

// XR callbacks can continue even when neither eye can draw. Stop the
// scene clock until Three has rebuilt its context. Leave session ownership
// with the runtime, including during the initial makeXRCompatible call.
function GraphicsWatch({ onLoss }: { onLoss: (lost: boolean) => void }) {
  useFrameResize();
  const gl = useThree(state => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onLoss(true);
      note('Graphics context lost');
    };
    const restored = () => {
      onLoss(false);
      note('Graphics context restored');
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    if (gl.getContext().isContextLost()) onLoss(true);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, onLoss]);
  return null;
}

/** Reports the first drawn frame, by which time the headset session can be started from code. */
function FirstFrame({ onFirstFrame }: { onFirstFrame: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    onFirstFrame();
  });
  return null;
}

/** Gives the session an installed app asked for on load to the renderer, once there is a renderer to give it to. */
function LaunchSession() {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    note('scene canvas ready');
    let pending: ReturnType<typeof setTimeout> | undefined;
    const release = takeLaunchSession((session) => {
      // After this component's siblings have connected to the renderer, so they hear the session start.
      pending = setTimeout(() => {
        if (!launchUnderWay() || gl.xr.isPresenting || gl.xr.getSession() === session) return;
        // The smoothest picture the headset offers, as the page's own button asks for.
        const rates = session.supportedFrameRates;
        if (rates?.length) {
          const fastest = Math.max(...rates);
          session.updateTargetFrameRate?.(fastest).then(() => note(`frame rate set to ${fastest}`), (reason: unknown) => note(`frame rate not set: ${String(reason)}`));
        }
        gl.xr.setSession(session).then(() => note('session handed to the scene'), (reason: unknown) => {
          note(`could not hand over the session: ${String(reason)}`);
          void session.end().catch(()=>{});
        });
      }, 0);
    });
    return () => { clearTimeout(pending); release(); };
  }, [gl]);

  useFramePace('Launch', 6);
  return null;
}

/** `/ar`: the solar system floating in the viewer's own room, for mixed-reality headsets. */
export default function ArApp() {
  const supported = useXRSessionModeSupported('immersive-ar');
  const vrSupported = useXRSessionModeSupported('immersive-vr');
  const [chapter] = useState(() => {
    const params=new URLSearchParams(location.search);
    if(!linkedPath && ['impossible-worlds','human-footprint','long-way-home'].includes(params.get('journey')??''))return linkedJourney(params);
    return readChapter(linkedPath ?? (params.get('journey')==='standing-in-shadow' ? '/'+location.search : null));
  });
  // A shared Europa chapter also names a valid standalone landing.
  // Let the journey open its preview and retain the remaining stops.
  const [moonLink] = useState(() => chapter ? undefined : moonView(linkedPath ?? ('/ar' + location.search)));
  // Even building a default Kraken pose samples the floor. Resolve the raw
  // destination first so the XR grant and the first frame needn't wait for it.
  const [coastLink] = useState(() => !chapter &&
    new URLSearchParams(linkedViewSearch(linkedPath) ?? location.search).get('scene') === 'kraken');
  const prepared = useCoast(coastLink);
  const sceneSearch = useMemo(() => chapter || !prepared ? '' :
    installedView(linkedPath ?? (coastLink ? '/ar' + location.search : null)) ?? location.search,
    [chapter, coastLink, prepared]);
  const transitLink = !chapter && !moonLink && !coastLink &&
    linkedViewSearch(linkedPath ?? '/ar' + location.search) === '?scene=io-transit';
  const eclipseLink = new URLSearchParams(sceneSearch).get('scene')==='europa-eclipse' ? sceneSearch : undefined;
  const titan = useMemo(() => titanView(sceneSearch), [sceneSearch]);
  const [lesson] = useState(() => {
    if (coastLink || moonLink) return;
    // A plain /ar scene link has no shell to supply its initial moon phase.
    if (!linkedPath && !new URLSearchParams(sceneSearch).has('viewpoint')) {
      return jupiterLesson(installedView('/ar' + sceneSearch) ?? '');
    }
    return jupiterLesson(sceneSearch);
  });
  const active = useSyncExternalStore(store.subscribe, inSession);
  const [route,setRoute] = useState<WebReturn>();
  useEffect(()=>{ if(active) setRoute(undefined); },[active]);
  const [error, setError] = useState<string | null>(null);
  const controls = useRef<ArControls | null>(null);
  const status = useRef(createSceneStatus());
  const stella = useArStella(controls);
  const [microphone, setMicrophone] = useState<'unasked' | 'ready' | 'refused'>('unasked');

  // Stella only listens while the headset session is running.
  const stopStella = stella.stop;
  useEffect(() => { if (!active) stopStella(); }, [active, stopStella]);

  useEffect(() => {
    const previous = document.title;
    document.title = 'Space Explorer · AR & VR';
    return () => { document.title = previous; };
  }, []);

  // A failure anywhere while the scene is on its way is shown in the headset, where there is no other place to read it.
  useEffect(() => {
    const failed = (event: ErrorEvent) => { status.current.error ??= event.message; };
    const rejected = (event: PromiseRejectionEvent) => { status.current.error ??= event.reason instanceof Error ? event.reason.message : String(event.reason); };
    window.addEventListener('error', failed);
    window.addEventListener('unhandledrejection', rejected);
    return () => {
      window.removeEventListener('error', failed);
      window.removeEventListener('unhandledrejection', rejected);
    };
  }, []);

  const leave = () => void store.getState().session?.end();

  const automatic = useSyncExternalStore(subscribeLaunch, launchUnderWay);
  const [entering, setEntering] = useState(false);
  const enter = (vr: boolean) => {
    if (entering || launchUnderWay() || givenWay()) return;
    // A deliberate choice supersedes any pending automatic retry.
    finishLaunch();
    setEntering(true);
    setError(null);
    const request = vr ? store.enterVR() : store.enterAR();
    request.catch(() => setError(vr ? 'VR did not start. Please try again.'
      : 'The headset did not start mixed reality. Please try again.'))
      .finally(() => setEntering(false));
  };

  // An installed app goes straight into the room, as headset apps are expected
  // to: opening it from the library counts as the viewer's go-ahead. If the
  // headset says no, the page stays as it is, with its button.
  const launched = useRef(false);
  const [lost, setLost] = useState(false);
  const [drawing, setDrawing] = useState(false);
  useEffect(() => {
    if (supported !== true || !drawing || launched.current) return;
    launched.current = true;
    retryOnFirstFrame();
  }, [supported, drawing]);

  // An installed app's page may never be shown on a screen, and the canvas only sets itself up when it
  // is measured, which a page that is not shown never is. A resize event makes it measure itself.
  useEffect(() => {
    if (!openedAsApp) return;
    let nudges = 0;
    const timer = setInterval(() => {
      window.dispatchEvent(new Event('resize'));
      if (++nudges >= 40 || inSession()) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (active && openedAsApp) {
      finishLaunch();
      note('session running in the scene');
      if (import.meta.env.PROD && location.search.startsWith('?launch=app') && 'serviceWorker' in navigator) {
        // Avoid competing with the launch grant, first paint and tracking.
        const timer = setTimeout(() => {
          navigator.serviceWorker.register('/room-worker.js', {
            scope: '/ar?launch=app', updateViaCache: 'none',
          }).then(registration => {
            const installing = registration.installing;
            if (installing) installing.addEventListener('statechange', () => {
              if (installing.state === 'redundant') note('Offline room update unavailable');
              if (installing.state === 'installed') note('Offline room saved');
            });
            else if (registration.active) note('Offline room available');
          }).catch(() => note('Offline room unavailable'));
        }, 3500);
        return () => clearTimeout(timer);
      }
    }
  }, [active]);

  // Handle each link once after placement. A chapter owns its destination,
  // even when the path also names a planet.
  const [sizes] = useState(() => readDiameterLink(linkedPath ?? ('/ar' + location.search)));
  const [survey] = useState(() => !chapter && surveyStop(linkedPath ?? '/ar' + location.search));
  const [observationLink] = useState(() => {
    const address = linkedPath ?? '/ar'+location.search;
    const [path,query] = address.split('#')[0].split('?');
    const values = new URLSearchParams(query).getAll('observation');
    if (path === '/planets/earth/moons/moon' && values.length === 1 &&
        ['apollo11', 'orion-flyby', 'earthset'].includes(values[0])) return values[0];
    if (path==='/planets/mars' && values.length===1 && values[0]==='gale-sunset') return 'gale-sunset';
    if (!['/', '/ar', '/ar/'].includes(path) || values.length!==1) return;
    if (values[0]==='apollo11' || values[0]==='orion-flyby' || values[0]==='earthset' || values[0]==='haumea' || values[0]==='odyssey' || values[0]==='gale-sunset' || values[0]==='gaia' || values[0]==='solargraph' || values[0]==='sunsets' || values[0]==='huygens-descent' || values[0]==='huygens' || values[0]==='hexagon') return values[0];
  });
  const [oceanLink] = useState(() => linkedOcean(linkedPath ?? '/ar'+location.search));
  const approachLink=linkedStudy(linkedPath ?? '/ar'+location.search)==='approach';
  const lunarLink=linkedStudy(linkedPath ?? '/ar'+location.search)==='lunar';
  const linked = useRef((survey ? survey.mode : undefined) ?? oceanLink?.moon ?? (transitLink ? 'io-transit' : lunarLink?'lunar':approachLink?'jupiter':observationLink ?? (moonLink ? null : sizes ? 'diameters' : chapter ? routes[chapter.id].chapters[chapter.index].scene : linkedBodyId(linkedPath))));
  useEffect(() => {
    if (!active || !linked.current) return;
    const timer = setInterval(() => {
      if (!linked.current || !controls.current) return;
      // Keep the lunar model as the return destination behind the exhibit.
      if (observationLink && linkedBodyId(linkedPath) === 'moon' && controls.current.focusId() !== 'moon') {
        controls.current.flyTo('moon');
        return;
      }
      const study=approachLink?'approach':lunarLink?'lunar':observationLink==='gaia'?'gaia':observationLink==='solargraph'?'solargraph':observationLink==='sunsets'?'sunsets':linkedStudy(linkedPath);
      const opened = transitLink ? controls.current.openPass() : sizes ? controls.current.showDiameters?.(sizes)
        : chapter ? controls.current.openChapter?.(chapter)
        : survey ? controls.current.showPhoto(survey.mode, false, survey.seconds)
        : observationLink==='apollo11' || observationLink==='orion-flyby' || observationLink==='earthset' || observationLink==='haumea' || observationLink==='odyssey' || observationLink==='gale-sunset' || observationLink==='huygens-descent' || observationLink==='huygens' || observationLink==='hexagon' ? controls.current.showPhoto(observationLink)
        : oceanLink ? controls.current.openDive(oceanLink)
        : study ? controls.current.openStudy(study,linkedPath?.split('?')[1] ?? location.search)
        : controls.current.flyTo(linked.current);
      if (!opened) return;
      note(`flying to the linked page: ${linked.current}`);
      linked.current = null;
      clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [active, chapter, sizes, observationLink, survey, lunarLink, approachLink, transitLink, oceanLink]);

  // Leaving the room is leaving the app: in the headset the page behind the session is never shown,
  // so staying on it would strand the viewer in an empty room with nothing to press.
  const entered = useRef(false);
  useEffect(() => {
    if (active) { entered.current = true; return; }
    if (!entered.current || !fromAppShell || givenWay()) return;
    note('closing the app');
    window.close();
  }, [active]);

  if (showingLaunchLog) {
    return (
      <div className="ar-page">
        <main className="ar-page__panel">
          <h1 className="ar-page__title">Last app launch</h1>
          <pre className="ar-page__log">{readLaunchLog()}</pre>
        </main>
      </div>
    );
  }

  return (
    <div className="ar-page">
      <Canvas
        frameloop={lost ? 'never' : 'always'}
        camera={{ position: [0, 1.5, 0], rotation: [-0.35, 0, 0], fov: 55 }}
        gl={{ antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.75 }}
        onCreated={({ gl }) => {
          gl.domElement.setAttribute('aria-hidden', 'true');
          // On Quest each synchronous shader info log can cost an entire XR
          // frame, even for a successful link. Keep diagnostics in development.
          if (import.meta.env.PROD) gl.debug.checkShaderErrors = false;
        }}
      >
        <GraphicsWatch onLoss={setLost} />
        <XR store={store}>
          {openedAsApp && <LaunchSession />}
          {!drawing && <FirstFrame onFirstFrame={() => { note('first frame drawn'); setDrawing(true); }} />}
          {/* The scene's pictures take a moment to load; the session need not wait for them. */}
          <SceneFailure statusRef={status}>
            <Suspense fallback={null}>
              {prepared && <ArScene moonLink={moonLink} linkedCoast={!!linkedPath && titan?.site === 'kraken'} onRoute={setRoute} eclipseLink={eclipseLink} titan={titan} lesson={lesson} controlsRef={controls} stella={stella.state} statusRef={status} onStellaTap={stella.toggle} onFocusChange={stella.describe} onLeave={leave} />}
            </Suspense>
          </SceneFailure>
          <Launching statusRef={status} onLeave={leave} />
        </XR>
      </Canvas>

      {!active && (
        <main className="ar-page__panel">
          <h1 className="ar-page__title">{chapter?.id==='standing-in-shadow'?'Standing in the Shadow':coastLink||survey?'Kraken Mare':lunarLink?'Lunar eclipse':observationLink==='apollo11' ? 'Tranquility Base' : observationLink==='orion-flyby' ? 'Orion · Simulation' : observationLink==='earthset' ? 'Earthset' : observationLink==='haumea' ? 'Inside Haumea' : observationLink==='odyssey' ? 'Mars Odyssey' : observationLink==='gale-sunset' ? 'Sunset on Mars' : observationLink==='hexagon' ? 'Saturn’s hexagon' : observationLink==='huygens-descent' ? 'Huygens descent' : observationLink==='huygens' ? 'Huygens on Titan' : observationLink==='gaia' ? 'Gaia star dance' : observationLink==='solargraph' ? 'Sunsets at 60° N' : observationLink==='sunsets' ? 'A year of sunsets' : moonLink?.rise ? 'Rise from Europa' : moonLink ? skyNames[moonLink.id] : transitLink ? 'Io crosses Jupiter' : eclipseLink ? 'Eclipse on Europa' : titan?.inspection ? 'Dragonfly' : titan ? (titan.site === 'kraken' ? 'Kraken Mare' : 'Titan dunes') : lesson ? 'Jupiter’s moons' : 'Space Explorer'}</h1>
          {route && <a className="ar-page__enter ar-page__route" href={route.href}>
            {route.label}
          </a>}
          {supported === false && vrSupported === false ? (
            <p className="ar-page__text">
              Open this page in the browser of a mixed-reality headset, such as Meta Quest 3, to put the planets in your room.
              This is a preview.
            </p>
          ) : (
            <>
              <p className="ar-page__text">{survey?'Select the gold marker to resume the illustrated flight on Cassini’s map.':coastLink&&!prepared?'Preparing the shore…':lunarLink?'Select the Moon to see the eclipse from Earth. In VR, choose Tycho and look up.':observationLink==='apollo11' ? 'Find the photographer in Buzz Aldrin’s visor.' : observationLink==='orion-flyby' ? 'Watch Earth disappear behind the Moon.' : observationLink==='earthset' ? 'Look back at Earth with the Artemis II crew.' : observationLink==='haumea' ? 'Explore an artist’s view of a world with two moons.' : observationLink==='odyssey' ? 'Explore Gale Crater from orbit and with Curiosity.' : observationLink==='gale-sunset' ? 'Watch the Sun set from Curiosity’s camera in Gale Crater.' : observationLink==='hexagon' ? 'Watch ten hours of polar weather through Cassini’s cameras.' : observationLink==='huygens-descent' ? 'Select the gold circle to follow Huygens to the ground.' : observationLink==='huygens' ? 'Compare life-size models with the photograph from Titan’s surface.' : observationLink==='gaia' ? 'Select the sky to follow one star. Compare the annual loop with its steady drift.' : observationLink==='solargraph' ? 'Face west near Saint Petersburg. Select a sunset or compare June and December.' : observationLink==='sunsets' ? 'Face west in Santa Monica. Select a light on the horizon to revisit that sunset.' : moonLink?.rise
                ? 'Start on the ice in VR or choose Enter Europa in your room. Select the orbit icon or say “Rise from Europa” to lift off.'
                : moonLink
                ? 'Hover above the site in VR or find the gold marker on the moon in your room.'
                : transitLink
                ? 'Watch the replay on the floating model. Gold shows the view from Europa. Blue traces Io’s shadow.'
                : eclipseLink
                ? 'In VR, press play to watch Io eclipse the Sun over Europa’s ice. In your room, follow Io’s shadow to the gold dot on Europa. Sizes and distances are illustrated.'
                : titan?.inspection
                ? 'Inspect the miniature in your room or stand beside Dragonfly in VR.'
                : titan
                ? 'VR opens at your saved viewpoint. In the room, explore Titan from orbit.'
                : lesson
                ? 'Opens paused at your selected moment. Pinch or pull the trigger to explore.'
                : 'Pinch or pull the trigger to focus. Select again to go back.'}</p>
              <div className="ar-page__modes">
              {supported && <button type="button" className="ar-page__enter" disabled={!drawing || automatic || entering} onClick={() => enter(false)}>In my room</button>}
              {vrSupported && <button type="button" className="ar-page__enter" disabled={!drawing || automatic || entering} onClick={() => enter(true)}>In space · VR</button>}
              </div>
              <p className="ar-page__text">Clear your space and stay in place. {vrSupported && 'VR hides your surroundings. '}Look down and select the exit arrow to leave.</p>
              {stella.state !== 'unavailable' && (
                microphone === 'ready' ? (
                  <p className="ar-page__text">Stella is ready. Inside, select the microphone and ask her to fly you to a planet.</p>
                ) : (
                  <>
                    <button type="button" className="ar-page__secondary" onClick={() => void allowMicrophone().then((ok) => setMicrophone(ok ? 'ready' : 'refused'))}>
                      Let Stella use the microphone
                    </button>
                    <p className="ar-page__text">
                      {microphone === 'refused'
                        ? 'The microphone is blocked for this page. Allow it in the browser’s site settings to talk to Stella.'
                        : 'Optional for voice navigation.'}
                    </p>
                  </>
                )
              )}
            </>
          )}
          <details className="ar-page__guide">
            <summary>Gestures &amp; scale</summary>
            <p>On Mars, open Olympus Mons or Valles Marineris. Select two points to compare elevation. Leave XR with both points marked to fly from the first to the second in your browser.</p>
            <p>Choose the camera in the overview for telescope photos. Select a detail to magnify it, drag to explore and select again to zoom out. The crosshair points out landmarks.</p>
            <p>Look down or select empty space to bring back the controls. Point at an icon for its name. With Stella, say “show controls” or “hide controls”.</p>
            <p>Hold and move with one hand. Use two to resize or turn. Point at a world to see its name.</p>
            <p>Illustration with enlarged worlds, compressed distances and accelerated time. Jupiter’s 4 : 2 : 1 view exaggerates tidal stretching.</p>
            <p>From Earth’s nearby scenes, open Bennu. Select the asteroid to enlarge the Nightingale sampling area. Drag to turn it. The <a href="https://science.nasa.gov/svs/asteroid-bennu-3d-models/" target="_blank" rel="noreferrer">OSIRIS-REx laser model</a> uses simplified OLA v21 terrain from NASA, CSA and York University. Lighting, grain and spin are illustrative.</p>
            <p>From Earth, select the dish to send a radio signal to <a href="https://science.nasa.gov/resource/voyager-3d-model/" target="_blank" rel="noreferrer">Voyager 1 (NASA VTAD model)</a>. Gold travels out, blue returns. The sizes and separation are illustrative. An immediate reply is assumed at the <a href="https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/" target="_blank" rel="noreferrer">one-light-day milestone</a>.</p>
            <p><JupiterCredit /></p>
            <p><EarthCredit /></p>
            <p>At Saturn, the lens focuses Titan. At Titan it reveals Cassini’s <a href="https://science.nasa.gov/resource/titan-mosaic-the-surface-under-the-haze/" target="_blank" rel="noopener noreferrer">infrared map</a> (NASA/JPL-Caltech/Univ. Arizona). The tint and orange haze are artistic. The Sun icon restores the haze.</p>
            <p>On Io, the stretch icon shows an exaggerated tide against a dashed sphere. The volcano icon reveals Juno’s measurements. Select a glow for its reading. <IoHeatCredit /></p>
            <p>At Titan, select the rotor icon to inspect Dragonfly. Drag to rotate, use two hands to move and resize. Select the dish, rotors or skids to highlight them. Select again to clear. With nothing highlighted, select the body to return. <a href="https://science.nasa.gov/3d-resources/dragonfly/" target="_blank" rel="noreferrer">Model adapted from Gary Allen Backus / Backus Creative Imaging via NASA</a>. Colors and scale are illustrative.</p>
            {vrSupported && <p>In VR, select Saturn or Titan, then the landing arrow. Look down for controls. Face a direction and select the flight arrow. Select the parked Dragonfly to step closer, then select a part to highlight it or the body to clear a highlight and again to return. Select empty space to hover. Face a new direction to fly again. Land on dunes or return to the bank at Kraken Mare. The dunes, parked vehicle placement, colors and Kraken Mare shore are artists’ impressions. The cliff texture uses grain statistics from <a href={grainSource} target="_blank" rel="noreferrer">Curiosity on Mars · NASA/JPL-Caltech/MSSS</a>.</p>}
          </details>
          {error && <p className="ar-page__text ar-page__text--error" role="alert">{error}</p>}
        </main>
      )}
    </div>
  );
}
