import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { XR, createXRStore, useXRSessionModeSupported } from '@react-three/xr';
import { ACESFilmicToneMapping } from 'three';
import { ArScene } from './ArScene';
import { Launching, SceneFailure } from './Launching';
import { linkedBodyId } from './arLink';
import { fromAppShell, givenWay, launchUnderWay, linkedPath, note, openedAsApp, readLaunchLog, showingLaunchLog, takeLaunchSession } from './launch';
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
const ray = { minDistance: 0, cursorModel: false, rayModel: { maxLength: 1 } } as const;

const store = createXRStore({
  offerSession: false,
  // The launch code answers the headset's own offer of a session, once, for mixed reality only.
  enterGrantedSession: false,
  // Passthrough already shows the viewer's real hands.
  hand: { model: false, grabPointer: false, touchPointer: false, teleportPointer: false, rayPointer: ray },
  controller: { grabPointer: false, teleportPointer: false, rayPointer: ray },
  anchors: false,
  hitTest: false,
  planeDetection: false,
  meshDetection: false,
  depthSensing: false,
  domOverlay: false,
  bodyTracking: false,
});

const inSession = () => store.getState().session != null;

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
    return takeLaunchSession((session) => {
      // After this component's siblings have connected to the renderer, so they hear the session start.
      setTimeout(() => {
        if (gl.xr.isPresenting) return;
        // The smoothest picture the headset offers, as the page's own button asks for.
        const rates = session.supportedFrameRates;
        if (rates?.length) {
          const fastest = Math.max(...rates);
          session.updateTargetFrameRate?.(fastest).then(() => note(`frame rate set to ${fastest}`), (reason: unknown) => note(`frame rate not set: ${String(reason)}`));
        }
        gl.xr.setSession(session).then(() => note('session handed to the scene'), (reason: unknown) => note(`could not hand over the session: ${String(reason)}`));
      }, 0);
    });
  }, [gl]);

  // How smoothly the first half minute ran, for the launch log.
  const pace = useRef({ frames: 0, seconds: 0, slowest: 0, reports: 0 });
  useFrame(({ gl: renderer }, delta) => {
    const count = pace.current;
    if (!renderer.xr.isPresenting || count.reports >= 6) return;
    count.frames++;
    count.seconds += delta;
    count.slowest = Math.max(count.slowest, delta);
    if (count.seconds < 5) return;
    note(`${Math.round(count.frames / count.seconds)} frames a second, slowest frame ${Math.round(count.slowest * 1000)} ms`);
    pace.current = { frames: 0, seconds: 0, slowest: 0, reports: count.reports + 1 };
  });
  return null;
}

/** `/ar`: the solar system floating in the viewer's own room, for mixed-reality headsets. */
export default function ArApp() {
  const supported = useXRSessionModeSupported('immersive-ar');
  const active = useSyncExternalStore(store.subscribe, inSession);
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
    document.title = 'Solar System in Your Room';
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

  const enter = () => {
    setError(null);
    store.enterAR().catch(() => setError('The headset did not start mixed reality. Please try again.'));
  };

  // An installed app goes straight into the room, as headset apps are expected
  // to: opening it from the library counts as the viewer's go-ahead. If the
  // headset says no, the page stays as it is, with its button.
  const launched = useRef(false);
  const [drawing, setDrawing] = useState(false);
  useEffect(() => {
    if (!openedAsApp || supported !== true || !drawing || launched.current || launchUnderWay()) return;
    launched.current = true;
    note('asking for the session after the first frame');
    store.enterAR().catch((reason: unknown) => {
      note(`session refused after the first frame: ${String(reason)}`);
      console.warn('[ar] could not start on launch; the button is still there:', reason);
    });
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

  useEffect(() => { if (active) note('session running in the scene'); }, [active]);

  // A link to a planet, moon or the Sun that the headset handed to the app flies there once the scene is placed.
  const linked = useRef(linkedBodyId(linkedPath));
  useEffect(() => {
    if (!active || !linked.current) return;
    const timer = setInterval(() => {
      if (!linked.current || !controls.current?.flyTo(linked.current)) return;
      note(`flying to the linked page: ${linked.current}`);
      linked.current = null;
      clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [active]);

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
        camera={{ position: [0, 1.5, 0], rotation: [-0.35, 0, 0], fov: 55 }}
        gl={{ antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.75 }}
        onCreated={({ gl }) => gl.domElement.setAttribute('aria-hidden', 'true')}
      >
        <XR store={store}>
          {openedAsApp && <LaunchSession />}
          {openedAsApp && !drawing && <FirstFrame onFirstFrame={() => { note('first frame drawn'); setDrawing(true); }} />}
          {/* The scene's pictures take a moment to load; the session need not wait for them. */}
          <SceneFailure statusRef={status}>
            <Suspense fallback={null}>
              <ArScene controlsRef={controls} stella={stella.state} statusRef={status} onStellaTap={stella.toggle} onFocusChange={stella.describe} onLeave={leave} />
            </Suspense>
          </SceneFailure>
          <Launching statusRef={status} onLeave={leave} />
        </XR>
      </Canvas>

      {!active && (
        <main className="ar-page__panel">
          <h1 className="ar-page__title">Solar System in Your Room</h1>
          {supported === false ? (
            <p className="ar-page__text">
              Open this page in the browser of a mixed-reality headset, such as Meta Quest 3, to put the planets in your room.
              This is a preview.
            </p>
          ) : (
            <>
              <p className="ar-page__text">
                Stand somewhere with a couple of steps of clear floor in front of you. Point at a planet and pinch, pull the trigger, or poke it with a finger, to fly to it.
                Its moons appear when you arrive, and you can fly to those too.
              </p>
              <p className="ar-page__text">
                Pinch and move your hand to slide everything around. Pinch with both hands and pull them apart to make it bigger. Turn them like a steering wheel to spin it, or roll both wrists forward to tip it over and look from above.
                Look down for the buttons: go to space, talk to Stella, leave.
              </p>
              <p className="ar-page__text">
                “Go to space” swaps your room for the stars. Stay inside the ring on the floor: step out of it and your room comes back, so you can see where you are going.
              </p>
              <button type="button" className="ar-page__enter" onClick={enter} disabled={supported !== true}>
                Enter mixed reality
              </button>
              {stella.state !== 'unavailable' && (
                microphone === 'ready' ? (
                  <p className="ar-page__text">Stella is ready. Inside, tap “Talk to Stella” and ask her to fly you to a planet.</p>
                ) : (
                  <>
                    <button type="button" className="ar-page__secondary" onClick={() => void allowMicrophone().then((ok) => setMicrophone(ok ? 'ready' : 'refused'))}>
                      Let Stella use the microphone
                    </button>
                    <p className="ar-page__text">
                      {microphone === 'refused'
                        ? 'The microphone is blocked for this page. Allow it in the browser’s site settings to talk to Stella.'
                        : 'Optional: do this first if you want to ask Stella, the voice guide, to fly you around.'}
                    </p>
                  </>
                )
              )}
            </>
          )}
          {error && <p className="ar-page__text ar-page__text--error" role="alert">{error}</p>}
        </main>
      )}
    </div>
  );
}
