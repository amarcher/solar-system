import { useEffect, useMemo, useRef } from 'react';
import { icons } from '../pilot/icons';
import { envelope, type Jezero } from './jezero';

export function WindPlayer({ audio }: { audio: Jezero }) {
  const input = useRef<HTMLInputElement>(null);
  const buffer = audio.buffer();
  const shape = useMemo(
    () =>
      buffer
        ? envelope(buffer.getChannelData(0))
            .map((h, i) => 'M' + (i * 3 + 1) + ' ' + (14 - h / 2) + 'v' + h)
            .join(' ')
        : '',
    [buffer],
  );
  useEffect(() => {
    if (!buffer) return;
    const update = () => {
      const bar = input.current;
      if (!bar) return;
      const t = audio.progress();
      bar.value = String(Math.floor(t * 1000));
      bar.setAttribute('aria-valuetext', Math.floor(t * buffer.duration) + ' of 18 seconds');
      bar.parentElement?.style.setProperty('--played', t * 100 + '%');
    };
    update();
    const timer = setInterval(update, 65);
    return () => clearInterval(timer);
  }, [audio, buffer]);
  if (audio.state === 'off') return null;
  if (!buffer)
    return (
      <div className="wind-player" role="status">
        {audio.state === 'loading' ? 'Loading Mars audio…' : 'Audio unavailable · Tap speaker to retry'}
      </div>
    );
  return (
    <div className="wind-player" role="group" aria-label="Perseverance recording · Jezero, 2021">
      {(['filtered', 'original'] as const).map((track) => {
        const label = track === 'filtered' ? 'Filter rover noise' : 'Play original audio';
        return (
          <button
            key={track}
            aria-label={label}
            title={label}
            aria-pressed={audio.state === track}
            onClick={() => void audio.start(track)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none">
              <path d={track === 'filtered' ? icons.wind : icons.soundHigh} />
            </svg>
          </button>
        );
      })}
      <div className="wind-player__trace">
        {[0, 1].map((i) => (
          <svg
            key={i}
            aria-hidden="true"
            viewBox="0 0 216 28"
            preserveAspectRatio="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d={shape} />
          </svg>
        ))}
        <input
          ref={input}
          type="range"
          min="0"
          max="1000"
          defaultValue="0"
          aria-label="Seek in Mars audio"
          onInput={(e) => audio.seek(e.currentTarget.valueAsNumber / 1000)}
        />
      </div>
    </div>
  );
}
