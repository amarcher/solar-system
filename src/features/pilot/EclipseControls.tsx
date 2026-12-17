import { CopyView } from './CopyView';
import { LensPicker } from './LensPicker';
import { useEffect, useState } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { eclipsePhase, type EclipseLens, eclipseStart, eclipseEnd, eclipseRate } from './eclipse';

export function EclipseControls({
  window: bounds,
  link,
  back,
  hangUp,
  lens,
  choose,
  voice,
  exit,
  hide,
}: {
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
  const phase = eclipsePhase(time, lens);
  const utc = new Date(time).toISOString().slice(11, 16) + ' UTC';
  return (
    <section className="tycho-eclipse" aria-label="Tycho eclipse replay">
      <div>
        <LensPicker active={lens} choose={choose} eclipse />
        {!bounds && <CopyView link={link} />}
      </div>
      <input
        type="range"
        min={0}
        max={Math.ceil((end - start) / 60000)}
        step={1}
        value={Math.round((time - start) / 60000)}
        aria-label="Eclipse time"
        aria-valuetext={phase + ', ' + day + ', ' + utc}
        onChange={(e) => {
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
            setRate(rate ? 0 : eclipseRate);
          },
        )}
        <time
          title={
            phase +
            ' · ' +
            day +
            ' · ' +
            (lens === 'telephoto' ? 'Peak slope' : 'Crater floor') +
            ' · Atmospheric glow is illustrative'
          }
        >
          {utc}
        </time>
        {hangUp
          ? icon('End conversation', 'M6 6h12v12H6Z', hangUp)
          : icon(
              'Voice or text command',
              'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0v-6M5 11a7 7 0 0 0 14 0M12 18v4',
              voice,
            )}
        {!bounds && icon('Orrery time', 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2', exit)}
        {icon('Hide controls', 'M6 6l12 12M6 18 18 6', hide)}
      </div>
    </section>
  );
}

function icon(name: string, path: string, onClick: () => void) {
  return (
    <button type="button" aria-label={name} title={name} onClick={onClick}>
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
