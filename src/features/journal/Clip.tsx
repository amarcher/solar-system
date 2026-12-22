import type { RootState } from '@react-three/fiber';
import { useLayoutEffect, useEffect, useRef, useState, type RefObject } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import type { Visit } from '../visit/model';
import { riseLabel, riseLink } from '../pilot/europaRise';
import { icons } from '../pilot/icons';
import { eclipseRate, eclipseEnd } from '../pilot/eclipse';

export type Scene = {
  visit?: Visit;
  renderer: RefObject<RootState['get'] | null>;
  manual: boolean;
  setManual: (manual: boolean) => void;
};

type Props = Scene & {
  canvas: RefObject<HTMLCanvasElement | null>;
  path: string;
  title: string;
  back: () => void;
  review: (url: string) => void;
};

function mark(d: string) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function Clip({ visit, renderer, manual, setManual, canvas, path, title, back, review }: Props) {
  const [seconds, duration] = useState(6);
  const [ascent, rise] = useState(false);
  const [flight, fly] = useState(false);
  const [audioAvailable, allowAudio] = useState(false);
  const [music, setMusic] = useState(false);
  const [progress, update] = useState<number>();
  const [failed, fail] = useState(false);
  const [url, setUrl] = useState('');
  const controller = useRef<AbortController | null>(null);
  const current = useRef(visit);
  useLayoutEffect(() => {
    current.current = visit;
  }, [visit]);
  const { timeRef } = useAstronomy();
  const pilot = visit?.pilot;
  const hasScore = !!pilot?.alignmentClock || ascent;
  const scored = hasScore && music && audioAvailable;
  useEffect(() => {
    if (!hasScore) return;
    let active = true;
    import('./encode')
      .then(({ canScore }) => canScore())
      .then((ok) => {
        if (active) allowAudio(ok);
      })
      .catch(() => {
        /* Keep video-only export available. */
      });
    return () => {
      active = false;
    };
  }, [hasScore]);
  const [start] = useState(() => timeRef.current);
  // Fit the remaining eclipse in the take rather than holding its last frame.
  const rate = pilot?.aim.eclipse
    ? Math.min(eclipseRate, (eclipseEnd - start) / (seconds * 1000))
    : undefined;
  const canFly =
    pilot?.place.level === 'surface' && !!pilot.aim.cruise && !pilot.aim.dragonfly && !pilot.aim.dated;
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  function reset() {
    controller.current?.abort();
    // Reconstruct every moving body, observer and clock from the original snapshot.
    location.replace(path + '&compose=photo');
  }
  async function render() {
    const preview = canvas.current;
    const ctx = preview?.getContext('2d');
    if (!preview || !ctx || !pilot || controller.current) return;
    const { signal } = (controller.current = new AbortController());
    update(0);
    try {
      const { encode } = await import('./encode');
      const next = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      let epoch = 0;

      const file = await encode(
        preview,
        ascent ? riseLabel : title,
        ascent ? riseLink : path,
        seconds,
        ascent
          ? 'Staged Europa ascent · enhanced orbital shapes and tidal flexing'
          : flight
            ? 'Forward flight'
            : rate !== undefined
              ? 'Eclipse · ' + Number(rate.toFixed(2)) + '×'
              : 'Hold position',
        async (time, cue) => {
          if (time === 0) {
            setManual(true);
            const deadline = performance.now() + 8000;
            const wait = async () => {
              await next();
              signal.throwIfAborted();
              if (performance.now() > deadline) throw new Error('Scene not ready');
            };
            while (renderer.current?.().frameloop !== 'never') await wait();
            // A queued invalidation can still run with a RAF timestamp after
            // switching to manual mode. Drain it with the saved pose held.
            while (renderer.current?.().internal.frames) await wait();
            epoch = renderer.current!().clock.elapsedTime;
            if (ascent) {
              current.current?.pilot?.startRise?.(seconds);
              while (current.current?.paused || !current.current?.pilot?.rise) await wait();
              // Let the surface tiles and orbit materials mount at the start pose.
              await wait();
              // Resolve the footprint and the camera's split terrain pass
              // without advancing the motion clock or encoding warmup frames.
              for (let i = 0; i < 4; i++) {
                renderer.current!().advance(epoch, false);
                await wait();
              }
            } else if (rate === undefined) {
              current.current?.pilot?.send('play');
              if (flight) current.current?.pilot?.send('fly');
              while (current.current?.paused || (flight && !current.current?.pilot?.aim.cruise?.moving))
                await wait();
            }
          }
          await next();
          signal.throwIfAborted();
          const root = renderer.current?.();
          if (root?.frameloop !== 'never' || !current.current?.pilot || root.gl.getContext().isContextLost())
            throw new Error('Scene changed');
          if (rate !== undefined) timeRef.current = start + time * 1000 * rate;
          // In manual mode Fiber expects elapsed seconds, not RAF milliseconds.
          // Copy before yielding since the GL drawing buffer is transient.
          root.advance(epoch + time, false);
          ctx.drawImage(root.gl.domElement, 0, 0);
          if (cue) {
            const clock = current.current.pilot.alignmentClock;
            if (!clock) throw new Error('Missing tidal scene');
            cue(time, clock, root.camera, root.size.width, current.current.pilot.rise?.ink ?? 1);
          }
          update(Math.floor((100 * time) / seconds));
        },
        signal,
        scored,
      );
      if (signal.aborted) return;
      const href = URL.createObjectURL(file);
      setUrl(href);
      review(href);
    } catch {
      if (!signal.aborted) fail(true);
    }
  }
  const again = (
    <button title="Reset to saved view" aria-label="Reset to saved view" onClick={reset}>
      {mark(icons.replay)}
    </button>
  );
  if (failed)
    return (
      <>
        <small role="alert">Couldn’t render MP4. Try a different browser.</small>
        {manual ? again : <button onClick={back}>Back</button>}
      </>
    );
  if (url)
    return (
      <>
        {again}
        <small>{seconds}s · MP4 · 30 fps</small>
        <a
          className="scene-photo__save"
          aria-label="Download MP4"
          title="Download MP4"
          href={url}
          download={
            'Space-Explorer-' +
            (ascent ? riseLabel : title).replace(/[^a-z0-9]+/gi, '-') +
            '-' +
            seconds +
            's.mp4'
          }
        >
          {mark('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')}
        </a>
      </>
    );
  if (progress !== undefined)
    return (
      <>
        <progress aria-label="Rendering video" value={progress} max={100} />
        <button aria-label="Cancel render" title="Cancel render" onClick={reset}>
          {mark(icons.stop)}
        </button>
      </>
    );
  return (
    <>
      <small>
        {rate !== undefined
          ? rate <= 0
            ? 'End of eclipse'
            : Number(rate.toFixed(2)) + '×'
          : ascent
            ? riseLabel
            : flight
              ? 'Forward flight'
              : 'Hold position'}{' '}
        · MP4 · 30 fps
      </small>
      <button title="Still camera" aria-label="Still camera" onClick={back}>
        {mark(icons.photo)}
      </button>
      {[6, 15, 30].map((n) => (
        <button key={n} aria-pressed={n === seconds} onClick={() => duration(n)}>
          {n}s
        </button>
      ))}
      {pilot?.startRise && (
        <button
          aria-label={riseLabel}
          title={riseLabel}
          aria-pressed={ascent}
          onClick={() => {
            rise(!ascent);
            fly(false);
            if (!ascent) duration(30);
          }}
        >
          {mark(icons.up)}
        </button>
      )}
      {hasScore && audioAvailable && (
        <button
          aria-label="Include tidal music"
          title="Include tidal music"
          aria-pressed={scored}
          onClick={() => setMusic(!music)}
        >
          {mark(scored ? icons.soundHigh : icons.soundOff)}
        </button>
      )}
      {canFly && (
        <button
          aria-label="Forward flight"
          title="Forward flight"
          aria-pressed={flight}
          onClick={() => {
            fly(!flight);
            rise(false);
          }}
        >
          {mark(icons.fly)}
        </button>
      )}
      <button
        aria-label="Render MP4"
        title="Render MP4"
        disabled={rate !== undefined && rate <= 0}
        onClick={render}
      >
        {mark(icons.play)}
      </button>
    </>
  );
}
