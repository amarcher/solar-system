import { destinations } from './chapters';
import { LightStrip } from './LightStrip';
import { JournalButton } from '../features/journal/access';
import { CopyView } from '../features/pilot/CopyView';
import { chapterPath } from './chapterLink';
import type { useJourneyNarration } from './useJourneyNarration';
import { useEffect, useState, useRef } from 'react';
import type { Journey } from './useJourney';
import { icons } from '../features/pilot/icons';
import './journey.css';

function ChapterStrip({ journey, close }: { journey: Journey; close: () => void }) {
  const { index, stops } = journey;
  const [preview, setPreview] = useState(index);
  return (
    <section className="journey__chapters" aria-label="Journey stops">
      <ol>
        {stops.map(({ scene }, i) => {
          const name = destinations[scene];
          return (
            <li key={scene}>
              <button
                type="button"
                aria-label={`Stop ${i + 1} · ${name}`}
                aria-current={index === i ? 'step' : undefined}
                onPointerEnter={() => setPreview(i)}
                onPointerLeave={() => setPreview(index)}
                onFocus={() => setPreview(i)}
                onBlur={() => setPreview(index)}
                onClick={() => {
                  if (i === index) close();
                  else journey.act(i);
                }}
              >
                <span aria-hidden="true">{i + 1}</span>
                <img
                  alt="" width="44" height="44"
                  src={`/scenes/chapters/${scene}.jpg`}
                  onError={e => { e.currentTarget.hidden = true; }}
                />
              </button>
            </li>
          );
        })}
      </ol>
      <span aria-hidden="true">{preview + 1} / {stops.length} · {destinations[stops[preview].scene]}</span>
    </section>
  );
}

export function JourneyBar({
  journey,
  narration,
}: {
  journey: Journey;
  narration: ReturnType<typeof useJourneyNarration>;
}) {
  const { act, ready, stop, stops, demo, index, last, narrative } = journey;
  const container = useRef<HTMLElement>(null);
  const [reading, read] = useState(false);
  const [previousFlash,rememberFlash]=useState(journey.flash);
  if(previousFlash!==journey.flash){
    rememberFlash(journey.flash);
    if(journey.flash)read(false);
  }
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
  // A flight or alignment can outlast the idle timer. Reveal the new
  // action on arrival so touch users needn't tap through to a moon.
  }, [ready, index, demo]);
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
    <>
    {journey.flash && !reading && <LightStrip flash={journey.flash} select={journey.selectLight} />}
    <nav
      ref={container}
      className="journey"
      data-route={journey.id}
      data-scene={ready ? stop.scene : undefined}
      aria-label={journey.title + ' journey'}
      data-reading={(reading && ready) || undefined}
    >
      {ready && index > 0 && button('Previous stop', 'M15 5l-7 7 7 7', () => act('previous'))}
      {ready ? (
        <button
          type="button"
          className="journey__dots"
          aria-label={'About this stop · ' + journey.stopTitle}
          title={journey.stopTitle}
          aria-expanded={reading}
          aria-description={narration?.enabled ? 'Journey narration on. Open notes to stop it.' : undefined}
          onClick={() => read(!reading)}
        >
          {stops.map((s, i) =>
            index === i && narration?.enabled ? (
              <svg
                key={s.scene}
                data-here=""
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                stroke="#ffcb7e"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                <path d={icons.soundHigh} />
              </svg>
            ) : (
              <i aria-hidden key={s.scene} data-here={index === i || undefined} />
            ),
          )}
        </button>
      ) : (
        button('Resume journey', 'M6 4l13 8-13 8Z', () => act('resume'))
      )}
      {demo && !journey.diving &&
        button(demo.label, icons[demo.icon], () => {
          read(false);
          act('demonstrate');
        })}
      {ready && !last && button('Next stop', 'M9 5l7 7-7 7', () => act('next'))}
      {button('End journey', 'M6 6l12 12M6 18 18 6', () => act('finish'))}
      {reading && ready && (
        <div className="journey__caption">
          <ChapterStrip journey={journey} close={() => read(false)} />
          <a href={journey.source} target="_blank" rel="noreferrer">
            {journey.stopTitle} ↗
          </a>
          <span role="status">{narrative}</span>
          <div>
            <JournalButton target={{ chapter: { id: journey.id, index } }} />
            {button('Pause journey', 'M8 5v14M16 5v14', () => act('pause'))}
            <CopyView
              key={journey.id + index}
              label="Copy chapter link"
              link={() => location.origin + chapterPath(journey)}
            />
            {narration &&
              button(narration.label, narration.enabled ? icons.soundOff : icons.soundHigh, () => {
                if (!narration.enabled) {
                  container.current
                    ?.querySelector<HTMLButtonElement>('.journey__dots')
                    ?.focus({ preventScroll: true });
                  read(false);
                }
                narration.toggle();
              })}
          </div>
        </div>
      )}
    </nav>
    </>
  );
}
