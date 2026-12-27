// The two eyes will see this pose at predictedDisplayTime. Callback start
// times include JS scheduling jitter. Keep that raw timing for diagnostics,
// but advance continuous motion on the display timeline when available.
type DisplayFrame = {
  session: Pick<XRSession, 'visibilityState'>;
  predictedDisplayTime?: number;
};

export function flightClock() {
  let session: DisplayFrame['session'] | undefined;
  let previous: number | undefined;
  return (frame: DisplayFrame | undefined, callbackSeconds: number) => {
    if (!frame || frame.session.visibilityState !== 'visible') {
      session = undefined;
      previous = undefined;
      return frame ? 0 : Math.max(0, callbackSeconds);
    }
    const time = frame.predictedDisplayTime;
    const current = Number.isFinite(time) ? time : undefined;
    const elapsed = session !== frame.session ? 0 :
      current !== undefined && previous !== undefined ? (current - previous) / 1000 : callbackSeconds;
    session = frame.session;
    previous = current;
    // A headset can suspend without a visibility event. Re-anchor on
    // return instead of catching up. Use the same five-second boundary
    // as framePace. Slow continuous frames must still make progress at
    // the terrain integrator's capped step.
    return elapsed > 0 && elapsed < 5 ? Math.min(.05, elapsed) : 0;
  };
}
