import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { gale, galeCenter } from '../features/curiosity/sunset';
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
  sequence,
}: {
  sequence?: { mars: boolean; detail: boolean; zoom: (detail: boolean) => void };
  control: RefObject<ClipControl | null>;
  back: () => void;
  report: (status: ClipStatus) => void;
  talk?: () => void;
  hangUp?: () => void;
}) {
  const mars = sequence?.mars;
  const center = mars ? galeCenter : stormCenter;
  const subject = mars ? gale : hexagon;
  const { end, fps } = sequence ? subject : { end: 239, fps: 30 };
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
  const screen = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = screen.current;
    if (!mars || !el || !playing) return;
    let timer = 0;
    const reveal = () => {
      delete el.dataset.quiet;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        el.dataset.quiet = '';
      }, 1800);
    };
    reveal();
    el.addEventListener('pointermove', reveal);
    el.addEventListener('pointerdown', reveal);
    return () => {
      clearTimeout(timer);
      delete el.dataset.quiet;
      el.removeEventListener('pointermove', reveal);
      el.removeEventListener('pointerdown', reveal);
    };
  }, [mars, playing]);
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
    <section ref={screen} className="roman-clip" data-gale={mars || undefined}>
      <header>
        {button(sequence ? 'Back' : 'Back to story', 'back', back)}
        <strong>
          {mars ? 'Gale Crater · Mars' : sequence ? 'Saturn’s hexagon' : 'Beta Carinae · Roman'}
        </strong>
        {(talk || hangUp) &&
          button(hangUp ? 'End conversation' : 'Talk to Stella', 'voice', (hangUp ?? talk)!)}
      </header>
      <div
        className={sequence ? 'polar-frames' : undefined}
        style={sequence ? undefined : { display: 'contents' }}
        onPointerDown={(e) => {
          if (!sequence || status === 'failed' || status === 'loading' || !e.isPrimary || e.button !== 0)
            return;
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
          poster={mars ? '/scenes/gale-first.jpg' : undefined}
          src={sequence ? subject.src : '/scenes/beta-carinae.mp4'}
          style={
            sequence?.detail
              ? {
                  transform: 'scale(3)',
                  transformOrigin: mars
                    ? center.x * 100 + '% ' + center.y * 100 + '%'
                    : (3 * center.x - 0.5) * 50 + '% ' + (3 * center.y - 0.5) * 50 + '%',
                }
              : undefined
          }
          muted
          playsInline
          autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches}
          aria-label={
            mars
              ? 'Curiosity watches the Sun set behind a ridge on Mars'
              : sequence
                ? sequence.detail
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
          {sequence &&
            button(sequence.detail ? 'Full image' : mars ? 'Show blue glow' : 'Show pale storm', 'lens', () =>
              sequence.zoom(!sequence.detail),
            )}
        </div>
      )}
      {mars ? (
        <a href={gale.source} target="_blank" rel="noreferrer">
          Curiosity · 2015 · 6 min 51 s · 4 frames
          <br />
          NASA/JPL-Caltech/MSSS/Texas A&amp;M Univ. ↗
        </a>
      ) : sequence ? (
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
