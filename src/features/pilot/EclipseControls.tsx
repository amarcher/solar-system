import { shadowGeometry, shadowPhase, shadowBrief, type ShadowPerspective } from './shadowView';
import { eclipseSite } from './lunarGuide';
import { TychoCredit } from './TychoCredit';
import { earthNightMap } from '../../data/textureManifest';
import { JournalButton } from '../journal/access';
import { CopyView } from './CopyView';
import { LensPicker } from './LensPicker';
import { useEffect, useState } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { eclipsePhase, type EclipseLens, eclipseStart, eclipseEnd } from './eclipse';

export function EclipseControls({
  side,
  perspective,
  window: bounds,
  resume,
  scrub,
  link,
  back,
  hangUp,
  lens,
  choose,
  voice,
  exit,
  hide,
}: {
  side?: ShadowPerspective;
  perspective: (side: ShadowPerspective | 'tycho') => void;
  resume: () => void;
  scrub: () => void;
  window?: import('./expedition').EclipseWindow;
  link: () => string | undefined;
  back?: () => void;
  hangUp?: () => void;
  lens: EclipseLens;
  voice: () => void;
  choose: (lens: EclipseLens) => void;
  exit: () => void;
  hide: () => void;
}) {
  const { timeRef, displayTime, rate, setRate, setDate } = useAstronomy();
  const [reading, setReading] = useState(false);
  const start = bounds?.start ?? eclipseStart;
  const end = bounds?.end ?? eclipseEnd;
  const [tick, setTick] = useState<{ ms: number; date: Date }>();
  useEffect(() => {
    if (!rate) return;
    const timer = window.setInterval(() => setTick({ ms: timeRef.current, date: displayTime }), 100);
    return () => clearInterval(timer);
  }, [rate, timeRef, displayTime]);
  const time = rate && tick?.date === displayTime ? Math.min(tick.ms, end) : displayTime.getTime();
  const day = bounds ? new Date(time).toISOString().slice(0, 10) : '14 March 2025';
  const phase = side
    ? shadowPhase(shadowGeometry(Math.min(end, Math.max(start, time))))
    : eclipsePhase(time, lens);
  const geometry = 'M2 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M7 8l15 2M7 16l15-2M16 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0';
  const utc = new Date(time).toISOString().slice(11, 16) + ' UTC';
  return (
    <section
      className="tycho-eclipse"
      aria-label="Tycho eclipse replay"
      onKeyDown={(event) => {
        if (reading && event.key === 'Escape') {
          event.stopPropagation();
          setReading(false);
          event.currentTarget.querySelector<HTMLButtonElement>('.tycho-time')?.focus();
        }
      }}
    >
      {reading && (
        <aside className="tycho-reading pilot-note" aria-label="Tycho eclipse details">
          <strong>
            {phase} · {day}
          </strong>
          {side ? (
            <>
              <p>
                {side === 'space'
                  ? shadowBrief
                  : 'From Earth’s center, north up. Sunlight passing through Earth’s atmosphere gives the eclipsed Moon its copper tint. The color is illustrative.'}
              </p>
              <p>
                {side === 'space'
                  ? 'Drag across the shadow to turn the view. Select Earth to watch the Moon. '
                  : ''}
                Select the Moon to go back to Tycho. The whole Moon and your site can enter darkness at
                different times.
              </p>
              <a href="https://science.nasa.gov/moon/eclipses/" target="_blank" rel="noreferrer">
                NASA · Eclipses
              </a>
            </>
          ) : (
            <>
              Tycho · {eclipseSite(lens)}
              <p>
                {phase === 'Totality'
                  ? 'Earth hides the Sun. The thin ring is sunlight filtering through Earth’s atmosphere.'
                  : phase === 'Partial eclipse'
                    ? 'Earth covers part of the Sun. Watch its curved edge move across the bright disk.'
                    : 'The Sun is in full view from here. Watch the gap between Earth and the Sun as time moves.'}
              </p>
              <details>
                <summary>Model &amp; sources</summary>
                <p>
                  The glow is illustrative. City lights use enhanced{' '}
                  <a href={earthNightMap.provenance.sourceUrl} target="_blank" rel="noreferrer">
                    NASA Black Marble imagery
                  </a>{' '}
                  when available.
                </p>
                <TychoCredit photo={false} />
              </details>
            </>
          )}
        </aside>
      )}
      {side ? (
        <div className="shadow-perspectives" role="group" aria-label="Eclipse perspectives">
          {icon(
            'Moon from Earth',
            'M12 2a10 10 0 1 0 .01 0M2 12h20M12 2q-10 10 0 20 10-10 0-20',
            () => perspective('earth'),
            side === 'earth',
          )}
          {icon('Earth’s shadow from space', geometry, () => perspective('space'), side === 'space')}
          {icon('Back to Tycho', 'M3 17l5-4 4 3 4-1 5 3M12 2v9m-4-4 4 4 4-4M3 21h18', () =>
            perspective('tycho'),
          )}
          {!bounds && <CopyView link={link} />}
        </div>
      ) : (
        <div className="tycho-optics">
          <LensPicker active={lens} choose={choose} eclipse />
          {icon('Earth’s shadow from space', geometry, () => perspective('space'))}
          {!bounds && (
            <>
              <CopyView link={link} />
              <JournalButton target={{ link }} />
            </>
          )}
        </div>
      )}
      <input
        type="range"
        min={0}
        max={Math.ceil((end - start) / 60000)}
        step={1}
        value={Math.round((time - start) / 60000)}
        aria-label="Eclipse time"
        aria-valuetext={phase + ', ' + day + ', ' + utc}
        onChange={(e) => {
          scrub();
          setRate(0);
          setDate(new Date(Math.min(end, start + Number(e.target.value) * 60000)));
        }}
      />
      <div>
        {back && icon('Back', 'M20 12H4m7-7-7 7 7 7', back)}
        {icon(
          rate ? 'Pause' : time >= end ? 'Replay' : 'Play',
          rate ? 'M8 5v14M16 5v14' : time >= end ? 'M4 10a8 8 0 1 1 2 8M4 4v6h6' : 'M6 4l13 8-13 8Z',
          () => {
            if (time >= end) setDate(new Date(start));
            if(rate)setRate(0);else resume();
          },
        )}
        <button
          type="button"
          className="tycho-time"
          aria-label={'About this eclipse, ' + utc}
          aria-expanded={reading}
          title="About this eclipse"
          onClick={() => setReading(!reading)}
        >
          <time>{utc}</time>
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
          >
            <circle cx="8" cy="8" r="7" />
            <path d="M8 7v5M8 4v1.5" strokeWidth="1.5" />
          </svg>
        </button>
        {hangUp
          ? icon('End conversation', 'M6 6h12v12H6Z', hangUp)
          : icon(
              'Voice or text command',
              'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0v-6M5 11a7 7 0 0 0 14 0M12 18v4',
              voice,
            )}
        {!bounds && !side && icon('Orrery time', 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2', exit)}
        {icon('Hide controls', 'M6 6l12 12M6 18 18 6', hide)}
      </div>
    </section>
  );
}

function icon(name: string, path: string, onClick: () => void, pressed?: boolean) {
  return (
    <button type="button" aria-label={name} aria-pressed={pressed} title={name} onClick={onClick}>
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d={path} />
      </svg>
    </button>
  );
}
