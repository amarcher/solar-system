import { CopyView } from '../features/pilot/CopyView';
import { chapterPath } from './chapterLink';
import { useReading } from './useReading';
import { useEffect, useState, useRef } from 'react';
import type { Journey } from './useJourney';
import { icons } from '../features/pilot/icons';
import './journey.css';

export function JourneyBar({ journey, talking }: { journey: Journey; talking: boolean }) {
  const { act, ready, stop, stops, demo, index, last, narrative } = journey;
  const container = useRef<HTMLElement>(null);
  const [reading, read] = useState(false);
  const listen = useReading(reading && !talking ? narrative : undefined);
  useEffect(() => {
    let timer = 0;
    const bar = container.current;
    const show = () => {
      if (!bar) return;
      delete bar.dataset.idle;
      clearTimeout(timer);
      timer = window.setTimeout(() => (bar.dataset.idle = 'true'), 4200);
    };
    const events = ['pointermove', 'pointerdown', 'keydown'];
    events.forEach((e) => window.addEventListener(e, show, true));
    show();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, show, true));
    };
  }, [ready, index]);
  const button = (label: string, icon: string, click: () => void) => (
    <button type="button" aria-label={label} title={label} onClick={click}>
      <svg
        aria-hidden
        width="21"
        height="21"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d={icon} />
      </svg>
    </button>
  );
  return (
    <nav
      ref={container}
      className="journey"
      aria-label={journey.title + ' journey'}
      data-reading={(reading && ready) || undefined}
    >
      {ready && index > 0 && button('Previous stop', 'M15 5l-7 7 7 7', () => act('previous'))}
      {ready ? (
        <button
          type="button"
          className="journey__dots"
          aria-label={'About this stop · ' + stop.title}
          title={stop.title}
          aria-expanded={reading}
          onClick={() => read(!reading)}
        >
          {stops.map((s, i) => (
            <i aria-hidden key={s.scene} data-here={index === i || undefined} />
          ))}
        </button>
      ) : (
        button('Resume journey', 'M6 4l13 8-13 8Z', () => act('resume'))
      )}
      {demo &&
        button(demo.label, icons[demo.icon], () => {
          read(false);
          act('demonstrate');
        })}
      {ready && !last && button('Next stop', 'M9 5l7 7-7 7', () => act('next'))}
      {button('End journey', 'M6 6l12 12M6 18 18 6', () => act('finish'))}
      {reading && ready && (
        <div className="journey__caption" role="status">
          <a href={stop.source} target="_blank" rel="noreferrer">
            {stop.title} ↗
          </a>
          {narrative}
          <div>
            {button('Pause journey', 'M8 5v14M16 5v14', () => act('pause'))}
            <CopyView key={journey.id + index} label="Copy chapter link"
              link={() => location.origin + chapterPath(journey)} />
            {!talking &&
              listen &&
              button('Read aloud', 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14', listen)}
          </div>
        </div>
      )}
    </nav>
  );
}
