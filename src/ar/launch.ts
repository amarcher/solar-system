/**
 * Starting the headset session when the page is opened as the installed app.
 *
 * An installed headset app is expected to go straight into the room, and
 * opening it from the library counts as the viewer's go-ahead. That go-ahead
 * does not last, and the app's page may never be shown on a screen at all, so
 * the session is asked for the moment the page loads, before the 3D scene
 * exists, and handed to the scene when it is ready.
 */

const params = new URLSearchParams(window.location.search);

/** True when this page is only being used to read back what the last launch did. */
export const showingLaunchLog = params.has('log');

/**
 * True when the page was opened as the installed headset app rather than in
 * the browser. The store's app shell provides a purchases service the browser
 * lacks, which is the test Meta recommends; the app's start address is a second sign.
 */
export const openedAsApp = !showingLaunchLog && ('getDigitalGoodsService' in window || params.get('launch') === 'app');

/** The same features the page's own button asks for. */
const SESSION_INIT: XRSessionInit = { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] };

const LOG_KEY = 'ar-launch-log';
const LOG_LIMIT = 80;
const lines: string[] = [];

/**
 * Records a step of the launch. A headset app has no console to read, so the
 * steps are kept on the device and shown by opening the page with `?log`.
 */
export function note(message: string) {
  if (!openedAsApp || lines.length >= LOG_LIMIT) return;
  lines.push(`${Math.round(performance.now())} ms  ${message}`);
  try {
    localStorage.setItem(LOG_KEY, lines.join('\n'));
  } catch {
    // Storage can be unavailable; the launch carries on without its log.
  }
}

export function readLaunchLog(): string {
  try {
    return localStorage.getItem(LOG_KEY) ?? 'No launch has been recorded on this device.';
  } catch {
    return 'This browser would not let the page read its launch log.';
  }
}

const describe = (reason: unknown) => (reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason));

let session: XRSession | null = null;
let asking = false;
let take: ((session: XRSession) => void) | null = null;

function ask(why: string) {
  if (asking || session || !navigator.xr) return;
  asking = true;
  note(`asking for the session (${why}); page ${document.visibilityState}, go-ahead ${navigator.userActivation?.isActive ?? 'unknown'}`);
  navigator.xr.requestSession('immersive-ar', SESSION_INIT).then(
    (started) => {
      asking = false;
      session = started;
      note('session started');
      started.addEventListener('end', () => {
        note('session ended');
        if (session === started) session = null;
      });
      take?.(started);
    },
    (reason: unknown) => {
      asking = false;
      note(`session refused: ${describe(reason)}`);
    },
  );
}

/** Asks for the session as early as the page can. Does nothing in an ordinary browser. */
export function startLaunch() {
  if (!openedAsApp) return;
  note(`launch: app service ${'getDigitalGoodsService' in window}, WebXR ${navigator.xr != null}, ${navigator.userAgent}`);
  window.addEventListener('error', (event) => note(`error: ${event.message}`));
  window.addEventListener('unhandledrejection', (event) => note(`unhandled: ${describe(event.reason)}`));
  document.addEventListener('visibilitychange', () => note(`page ${document.visibilityState}`));
  // Some headsets announce that an app may start its session instead of honouring a request made on load.
  navigator.xr?.addEventListener('sessiongranted', () => ask('granted by the headset'));
  ask('on load');
}

/** Hands the launch session to the scene: now if it has started, otherwise when it does. */
export function takeLaunchSession(receive: (session: XRSession) => void): () => void {
  take = receive;
  if (session) receive(session);
  return () => { if (take === receive) take = null; };
}

/** True while a launch session is being asked for or is running, so the page does not ask for a second one. */
export const launchUnderWay = () => asking || session != null;
