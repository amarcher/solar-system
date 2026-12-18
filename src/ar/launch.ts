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
// A shared scene offers both the tabletop and the immersive visit. Let
// the viewer pick before consuming a grant, even in the installed shell.
export const openedAsApp = !showingLaunchLog && !params.has('scene') && ('getDigitalGoodsService' in window || params.get('launch') === 'app');

/** The same features the page's own button asks for. */
const SESSION_INIT: XRSessionInit = { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] };

/**
 * True when the page was opened at the app's own start address, or handed over by an Android app.
 * The browser can also carry the purchases service, so its visits are logged apart from the app's.
 */
export const fromAppShell = params.get('launch') === 'app' || document.referrer.startsWith('android-app://');
/** The main-site address the app was opened with, when the headset handed it a link. */
export const linkedPath = fromAppShell ? params.get('link') : null;
const LOG_KEY = fromAppShell ? 'ar-launch-log-app' : 'ar-launch-log-browser';
const LOG_KEYS = [['The app', 'ar-launch-log-app'], ['The browser', 'ar-launch-log-browser']] as const;
const LOG_LIMIT = 80;
/** How many earlier launches are kept, so reading the log late does not lose the launch that mattered. */
const EARLIER_LAUNCHES = 3;
const BETWEEN_LAUNCHES = '\n\n--- the launch before ---\n';
const lines: string[] = [];
let earlier: string[] | null = null;

/**
 * Records a step of the launch. A headset app has no console to read, so the
 * steps are kept on the device and shown by opening the page with `?log`.
 */
export function note(message: string) {
  if (!openedAsApp || lines.length >= LOG_LIMIT) return;
  lines.push(`${Math.round(performance.now())} ms  ${message}`);
  try {
    earlier ??= (localStorage.getItem(LOG_KEY) ?? '').split(BETWEEN_LAUNCHES).filter(Boolean).slice(0, EARLIER_LAUNCHES);
    localStorage.setItem(LOG_KEY, [lines.join('\n'), ...earlier].join(BETWEEN_LAUNCHES));
  } catch {
    // Storage can be unavailable; the launch carries on without its log.
  }
  if (fromAppShell) sendSoon();
}

/**
 * Temporary, while the app is being tested: the app's log is also sent to the
 * site, so it can be read without the tester reading it aloud from the headset.
 */
const LAUNCH_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let sending: ReturnType<typeof setTimeout> | null = null;

function send() {
  sending = null;
  void fetch(`/api/ar-log?launch=${LAUNCH_ID}`, { method: 'POST', body: lines.join('\n'), keepalive: true }).catch(() => { /* the log is a courtesy */ });
}

function sendSoon() {
  sending ??= setTimeout(send, 300);
}

export function readLaunchLog(): string {
  try {
    const found = LOG_KEYS.flatMap(([who, key]) => {
      const log = localStorage.getItem(key);
      return log ? [`=== ${who} ===\n${log}`] : [];
    });
    return found.length ? found.join('\n\n') : 'No launch has been recorded on this device.';
  } catch {
    return 'This browser would not let the page read its launch log.';
  }
}

const describe = (reason: unknown) => (reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason));

let session: XRSession | null = null;
let asking = false;
let finished = false;
let retry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
export function subscribeLaunch(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function notify() {
  for (const listener of listeners) listener();
}
const granted = () => ask('granted by the headset');

// A grant is useful only until a session starts. A late event after
// Leave must never take the viewer back into immersive mode.
export function finishLaunch() {
  finished = true;
  clearTimeout(retry);
  navigator.xr?.removeEventListener('sessiongranted', granted);
}

export function failLaunch() {
  finishLaunch();
  void session?.end().catch(()=>{});
}

let take: ((session: XRSession) => void) | null = null;
let retries = 0;

function ask(why: string) {
  if (finished || asking || session || !navigator.xr) return;
  clearTimeout(retry);
  asking = true;
  notify();
  note(`asking for the session (${why}); page ${document.visibilityState}, go-ahead ${navigator.userActivation?.isActive ?? 'unknown'}`);
  navigator.xr.requestSession('immersive-ar', SESSION_INIT).then(
    (started) => {
      asking = false;
      if (finished) {
        notify();
        void started.end().catch(()=>{});
        return;
      }
      finishLaunch();
      session = started;
      note('session started');
      started.addEventListener('end', () => {
        note('session ended');
        if (session === started) session = null;
        notify();
      });
      take?.(started);
    },
    (reason: unknown) => {
      asking = false;
      notify();
      if (finished) return;
      // A refusal is final for automatic attempts. Leave both manual
      // entry buttons available without asking for permission twice.
      if (reason instanceof DOMException && reason.name === 'NotAllowedError') finishLaunch();
      note(`session refused: ${describe(reason)}`);
      // An earlier copy of the app may still be letting go of the headset.
      if (!finished && fromAppShell && retries++ < 3) retry = setTimeout(() => ask('again'), 1500);
    },
  );
}

/** Asks for the session as early as the page can. Does nothing in an ordinary browser. */
export function startLaunch() {
  if (!openedAsApp) return;
  note(`launch at ${new Date().toLocaleString()}: app service ${'getDigitalGoodsService' in window}, WebXR ${navigator.xr != null}, ${navigator.userAgent}`);
  window.addEventListener('error', (event) => note(`error: ${event.message}`));
  window.addEventListener('unhandledrejection', (event) => note(`unhandled: ${describe(event.reason)}`));
  document.addEventListener('visibilitychange', () => note(`page ${document.visibilityState}`));
  // Some headsets announce that an app may start its session instead of honouring a request made on load.
  navigator.xr?.addEventListener('sessiongranted', granted);
  makeWayForNewerCopies();
  ask('on load');
}

let standingDown = false;
/** True once this copy of the app's page has given way to a newer one, and must never request another session. */
export const givenWay = () => standingDown;

/**
 * The headset can leave an earlier copy of the app's page running behind a new one. Only one copy can
 * hold the headset, and two drawing at once cut the frame rate, so the newest copy wins: an earlier
 * copy gives up its session and closes. Giving up the session also shuts the window the new copy is
 * shown in; the app's shell sees its page die at once and starts once more, this time alone.
 */
function makeWayForNewerCopies() {
  if (!fromAppShell || !('BroadcastChannel' in window)) return;
  const copies = new BroadcastChannel('ar-app-copies');
  copies.addEventListener('message', (event) => {
    if (event.data === 'closed') { ask('an earlier copy stood down'); return; }
    if (event.data !== 'opened' || standingDown) return;
    standingDown = true;
    // Disarm both pending retries and grants while session.end() settles.
    finishLaunch();
    note('a newer copy of the app opened; this one is standing down');
    const blank = () => {
      copies.postMessage('closed');
      copies.close();
      window.close();
      // A copy the headset will not let close is at least left blank and idle.
      setTimeout(() => window.location.replace('about:blank'), 500);
    };
    if (session) session.end().then(blank, blank);
    else blank();
  });
  copies.postMessage('opened');
}

/** Hands the launch session to the scene: now if it has started, otherwise when it does. */
export function takeLaunchSession(receive: (session: XRSession) => void): () => void {
  take = receive;
  if (session) receive(session);
  return () => { if (take === receive) take = null; };
}

/** True while a launch session is being asked for or is running, so the page does not ask for a second one. */
export const launchUnderWay = () => asking || session != null;
// The first frame, sessiongranted, timer and takeover messages can all
// arrive before requestSession resolves. They must share one pending request.
export function retryOnFirstFrame() {
  if (openedAsApp) ask('after the first frame');
}
