import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { hexagon, stormCenter } from '../features/rings/hexagon';
import { icons } from '../features/pilot/icons';
import { betaReport, type ClipStatus, type CoronagraphAction } from './coronagraph';

export type ClipControl = { run: (action: CoronagraphAction) => void };
export function ObservationClip({
  control,
  back,
  report,
  talk,
  hangUp,
  polar,
}: {
  polar?: { detail: boolean; zoom: (detail: boolean) => void };
  control: RefObject<ClipControl | null>;
  back: () => void;
  report: (status: ClipStatus) => void;
  talk?: () => void;
  hangUp?: () => void;
}) {
  const { end, fps } = polar ? hexagon : { end: 239, fps: 30 };
  const drag = useRef<{ x: number; dragging: boolean } | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [frame, setFrame] = useState(0);
  const [status, update] = useState<ClipStatus>('loading');
  useEffect(() => {
    report(status);
  }, [report, status]);
  const mark = (v: HTMLVideoElement) => {
    const n = Math.min(end, Math.floor(v.currentTime * fps + 0.0001));
    setFrame(n);
    if (v.paused && !v.error) update(n === 0 ? 'first' : n === end ? 'last' : 'paused');
  };
  function seek(n: number) {
    const v = video.current!;
    v.pause();
    v.currentTime = (n + 0.5) / fps;
    setFrame(n);
  }
  function run(action: CoronagraphAction) {
    const v = video.current!;
    if (action === 'first' || action === 'last') return seek(action === 'first' ? 0 : end);
    if (action === 'pause') return v.pause();
    if (action === 'replay' || v.currentTime >= end / fps) v.currentTime = 0;
    void v.play().catch(() => {
      if (!v.error && v.paused) mark(v);
    });
  }
  useImperativeHandle(control, () => ({ run }));
  const playing = status === 'playing';
  const button = (label: string, icon: keyof typeof icons, press: () => void) => (
    <button type="button" aria-label={label} title={label} onClick={press}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.7"
        fill="none"
        aria-hidden="true"
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  return (
    <section className="roman-clip">
      <header>
        {button(polar ? 'Back' : 'Back to story', 'back', back)}
        <strong>{polar ? 'Saturn’s hexagon' : 'Beta Carinae · Roman'}</strong>
        {(talk || hangUp) &&
          button(hangUp ? 'End conversation' : 'Talk to Stella', 'voice', (hangUp ?? talk)!)}
      </header>
      <div
        className={polar ? 'polar-frames' : undefined}
        style={polar ? undefined : { display: 'contents' }}
        onPointerDown={(e) => {
          if (!polar || status === 'failed' || status === 'loading' || !e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, dragging: false };
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (!start.dragging && Math.abs(start.x - e.clientX) < 5) return;
          start.dragging = true;
          const rect = e.currentTarget.getBoundingClientRect();
          seek(Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * end));
        }}
        onClick={() => {
          if (!drag.current?.dragging) run(playing ? 'pause' : 'play');
          drag.current = null;
        }}
      >
        <video
          ref={video}
          src={polar ? hexagon.src : '/scenes/beta-carinae.mp4'}
          style={
            polar?.detail
              ? {
                  transform: 'scale(3)',
                  transformOrigin:
                    (3 * stormCenter.x - 0.5) * 50 + '% ' + (3 * stormCenter.y - 0.5) * 50 + '%',
                }
              : undefined
          }
          muted
          playsInline
          autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches}
          aria-label={
            polar
              ? polar.detail
                ? 'Pale storm on Saturn'
                : 'Cassini’s false-color view of Saturn’s north pole'
              : 'Roman’s coronagraph gradually suppresses the glare of Beta Carinae'
          }
          onLoadedData={(e) => mark(e.currentTarget)}
          onPlaying={() => update('playing')}
          onTimeUpdate={(e) => mark(e.currentTarget)}
          onSeeked={(e) => mark(e.currentTarget)}
          onPause={(e) => mark(e.currentTarget)}
          onEnded={() => update('last')}
          onError={() => update('failed')}
        />
      </div>
      {status === 'failed' ? (
        <p role="alert">Sequence unavailable</p>
      ) : (
        <div className="roman-clip__timeline">
          {button(
            playing ? 'Pause sequence' : status === 'last' ? 'Replay sequence' : 'Play sequence',
            playing ? 'pause' : status === 'last' ? 'replay' : 'play',
            () => run(playing ? 'pause' : 'play'),
          )}
          <input
            type="range"
            min={0}
            max={end}
            value={frame}
            aria-label="Sequence frame"
            aria-valuetext={`Frame ${frame + 1} of ${end + 1}`}
            onPointerDown={() => run('pause')}
            onChange={(e) => seek(e.currentTarget.valueAsNumber)}
          />
          {polar &&
            button(polar.detail ? 'Full image' : 'Show pale storm', 'lens', () => polar.zoom(!polar.detail))}
        </div>
      )}
      {polar ? (
        <a href={hexagon.source} target="_blank" rel="noreferrer">
          Cassini · False color · 10 Dec 2012 · 10 h<br />
          NASA/JPL-Caltech/SSI/Hampton University ↗
        </a>
      ) : (
        <a href={betaReport.link} target="_blank" rel="noreferrer">
          NASA, JPL, Caltech/IPAC, STScI ↗<br />
          Processing by Garreth Ruane, Joon Seo and Robert Hurt
        </a>
      )}
    </section>
  );
}
