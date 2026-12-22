import { doubleEclipse, doubleLink, shadowCursor, shadowEnd } from '../../astronomy/doubleEclipse';
import { shadowPassages, nextShadow, midpoint, moonName, trio } from '../../astronomy/jovianLight';
import { pairs } from '../../astronomy/jovianMeetings';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  approachSamples,
  meetingLink,
  meetingDistance,
  pairNames,
  relativePull,
  type Comparison,
  type Pair,
} from '../../astronomy/jovianMeetings';
import { useAstronomy } from '../../astronomy/useAstronomy';
import type { useJovianMeeting } from '../../hooks/useJovianMeeting';
import { formatDate, formatTime } from './clockFormat';
import { CopyView } from '../../features/pilot/CopyView';
import './MeetingPanel.css';

type Meetings = ReturnType<typeof useJovianMeeting>;
type Props = { meetings?: Meetings; close: () => void; children: ReactNode };

export function MeetingPanel({ meetings, close, children }: Props) {
  const [expanded, setExpanded] = useState(false);
  if (!meetings?.comparison || !meetings.pair || expanded) return children;
  return (
    <Approach
      key={meetings.comparison.alignment}
      model={meetings}
      close={close}
      expand={() => setExpanded(true)}
      pair={meetings.pair}
      comparison={meetings.comparison}
    />
  );
}

const colors = { ratio: '#ffc879', gradient: '#89ebff' };
const steps = 1000;
function curve(pair: Pair, comparison: Comparison) {
  // Both lines use the same linear scale. Sample the ephemeris once per
  // selected event. Live readings and the cursor use the exact clock time.
  const points = approachSamples(pair, comparison);
  const peak = Math.max(...points.map((p) => Math.max(p.gradient, p.ratio)));
  const y = (v: number) => 48 - (42 * v) / peak;
  const path = (key: keyof typeof colors) =>
    points.map((p, i) => (i ? 'L' : 'M') + 2 * i + ' ' + y(p[key]).toFixed(2)).join('');
  return { ratio: path('ratio'), gradient: path('gradient'), y };
}

function Approach({
  model,
  pair,
  comparison,
  close,
  expand,
}: {
  model: Meetings;
  pair: Pair;
  comparison: Comparison;
  close: () => void;
  expand: () => void;
}) {
  const { setPlot } = model;
  const { timeRef, displayTime, rate } = useAstronomy();
  const [sample, setSample] = useState(displayTime.getTime());
  useEffect(() => {
    if (!rate) return;
    let id: number;
    let previous = -Infinity;
    function update(now: number) {
      if (now - previous >= 33) {
        setSample(timeRef.current);
        previous = now;
      }
      id = requestAnimationFrame(update);
    }
    id = requestAnimationFrame(update);
    return () => cancelAnimationFrame(id);
  }, [timeRef, rate]);
  const graph = useMemo(() => curve(pair, comparison), [pair, comparison]);
  const time = rate ? sample : displayTime.getTime();
  const fraction = Math.min(
    1,
    Math.max(0, (time - comparison.opposition) / (comparison.alignment - comparison.opposition)),
  );
  const bars = model.double ? doubleEclipse().lanes : shadowPassages(comparison);
  const next = nextShadow(comparison, time);
  const dark = bars
    .filter((p) => p.start <= time && p.end >= time)
    .map((p) => moonName(p.id))
    .join(' and ');
  const barScale = 200 / (comparison.alignment - comparison.opposition);
  const date = new Date(time);
  const values = relativePull(comparison.far, meetingDistance(pair, time));
  const playLabel = model.double
    ? rate
      ? 'Pause double eclipse'
      : time >= shadowEnd
        ? 'Replay double eclipse'
        : 'Play double eclipse'
    : rate
      ? 'Pause approach'
      : model.stop === 'alignment'
        ? 'Replay full approach'
        : 'Play approach';
  const pairLabel = pairNames[pair];
  return (
    <div
      ref={setPlot}
      className="time-controls meeting-panel"
      role="group"
      aria-label={model.double ? 'Jupiter double eclipse' : 'Mutual pull of ' + pairLabel}
    >
      <header>
        <button
          type="button"
          aria-label={playLabel}
          title={playLabel}
          onClick={() => (rate ? model.pause() : model.play())}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            {rate ? (
              <path fill="currentColor" d="M6 4h4v16H6zM14 4h4v16h-4z" />
            ) : (
              <path fill="currentColor" d="M6 3L21 12 6 21Z" />
            )}
          </svg>
        </button>
        <button
          type="button"
          className="time-controls__display"
          aria-label="Edit date or choose another pair"
          title="Edit date or choose another pair"
          onClick={expand}
        >
          <span className="meeting-panel__heading">
            <span className="meeting-panel__pair">
              {pairLabel.split(' and ').map((name, i) => (
                <span key={name} style={{ color: i ? '#94ecff' : '#ffc672' }}>
                  {name}
                </span>
              ))}
            </span>
            <span>
              <span>{formatDate(date)}</span> <span>{formatTime(date)} UTC</span>
            </span>
          </span>
          <svg width="12" height="10" viewBox="0 0 12 10" aria-hidden>
            <path d="M1 7l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Restore time"
          title="Restore time"
          onClick={() => {
            model.restore();
            close();
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            aria-hidden
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2" />
          </svg>
        </button>
        <CopyView
          label={model.double ? 'Copy double eclipse' : 'Copy moon approach'}
          link={() =>
            new URL(
              model.double ? doubleLink(timeRef.current) : meetingLink(pair, comparison, timeRef.current),
              location.origin,
            ).href
          }
        />
      </header>
      {model.double ? (
        <div className="meeting-panel__plot">
          <button
            type="button"
            title="Replay double eclipse from the start"
            aria-label="Restart double eclipse"
            onClick={() => model.play(true)}
          >
            <svg
              viewBox="0 0 24 24"
              width="21"
              height="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden
            >
              <path d="M4 4v6h6M4 10a8 8 0 1 1 1 7" />
            </svg>
          </button>
          <div className="meeting-panel__track">
            <svg viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden>
              {doubleEclipse().lanes.map(({ id, start, end }, i) => {
                const color = i ? colors.gradient : colors.ratio;
                return (
                  <g key={id} transform={'translate(0 ' + (13 + i * 24) + ')'}>
                    <rect
                      x={shadowCursor(start) * 200}
                      y="-9"
                      width={(shadowCursor(end) - shadowCursor(start)) * 200}
                      height="18"
                      rx="6"
                      fill="#2c4a76"
                    />
                    <path d="M0 0H200" stroke={color} opacity=".6" strokeDasharray="3 2" />
                    <circle
                      cx={200 * shadowCursor(time)}
                      r="5.5"
                      stroke={color}
                      strokeWidth="2"
                      fill={time >= start && time <= end ? '#09101c' : color}
                    />
                  </g>
                );
              })}
            </svg>
            <input
              type="range"
              min="0"
              max={steps}
              aria-label="Double eclipse time"
              aria-valuetext={formatTime(date) + ' UTC. ' + (dark ? dark + ' in shadow.' : 'Both sunlit.')}
              value={Math.round(steps * shadowCursor(time))}
              onChange={(e) => model.seek(e.currentTarget.valueAsNumber / steps)}
            />
          </div>
          <button
            type="button"
            aria-label="Pause with both moons in shadow"
            title="Pause with both moons in shadow"
            onClick={model.overlap}
          >
            <svg viewBox="0 0 32 24" width="28" height="24" fill="none" strokeWidth="2" aria-hidden>
              <circle cx="9" cy="12" r="5" stroke="#ffc672" />
              <circle cx="23" cy="12" r="6" stroke="#94ecff" />
            </svg>
          </button>
        </div>
      ) : (
        <>
          <div className="meeting-panel__plot">
            {(['opposition', 'alignment'] as const).map((stop) => {
              const aligned = stop === 'alignment';
              const label = aligned ? 'Return to this alignment' : 'Show on opposite sides of Jupiter';
              return (
                <button
                  key={stop}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={model.stop === stop}
                  onClick={() => {
                    model.jump(stop);
                    close();
                  }}
                >
                  <svg width="44" height="18" viewBox="0 0 44 18" aria-hidden>
                    <path d="M5 9h34" stroke="currentColor" opacity=".45" />
                    <circle cx={aligned ? 8 : 22} cy="9" r="7" fill="#b29985" />
                    <circle cx={aligned ? 23 : 5} cy="9" r="3.5" fill="#ffc672" />
                    <circle cx="39" cy="9" r="4" fill="#94ecff" />
                  </svg>
                </button>
              );
            })}
            <div className="meeting-panel__track">
              <svg viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden>
                <path d="M0 48H200M0 27H200M0 6H200" stroke="#ffffff20" strokeDasharray="2 3" />
                {bars.map(({ id, start, end }) => (
                  <rect
                    key={start + id}
                    x={(start - comparison.opposition) * barScale}
                    y={trio.indexOf(id) * 5 + 1}
                    rx="1"
                    width={(end - start) * barScale}
                    height="3.6"
                    fill={
                      pairs[pair][0] === id
                        ? colors.ratio
                        : pairs[pair][1] === id
                          ? colors.gradient
                          : '#d4acff'
                    }
                    opacity={start <= time && end >= time ? 1 : 0.68}
                  />
                ))}
                <path d={'M' + fraction * 200 + ' 0v50'} stroke="white" opacity=".75" />
                {(['gradient', 'ratio'] as const).map((key) => (
                  <g key={key}>
                    <path
                      d={graph[key]}
                      fill="none"
                      stroke={colors[key]}
                      strokeWidth="2"
                      strokeDasharray={key === 'ratio' ? '4 2' : undefined}
                    />
                    <circle
                      cx={fraction * 200}
                      cy={graph.y(values[key])}
                      r="4"
                      fill={colors[key]}
                      stroke="#101725"
                    />
                  </g>
                ))}
              </svg>
              <input
                type="range"
                min={0}
                max={steps}
                value={Math.round(steps * fraction)}
                aria-label={'Approach of ' + pairLabel}
                aria-valuetext={
                  formatDate(date) +
                  ' ' +
                  formatTime(date) +
                  ' UTC. Mutual pull ' +
                  values.ratio.toFixed(1) +
                  ' times, tidal gradient ' +
                  values.gradient.toFixed(1) +
                  ' times opposition.' +
                  (dark ? ' ' + dark + ' in Jupiter’s shadow.' : '')
                }
                onClick={(e) => {
                  // The invisible native thumb can swallow taps just beside the current instant.
                  if (!e.detail) return;
                  const track = e.currentTarget.parentElement!.getBoundingClientRect();
                  model.seek(Math.round((steps * (e.clientX - track.left)) / track.width) / steps);
                }}
                onChange={(e) => model.seek(e.currentTarget.valueAsNumber / steps)}
              />
            </div>
          </div>
          <div className="meeting-panel__values">
            <span title="Mutual force relative to opposition" style={{ color: colors.ratio }}>
              Pull <b>{values.ratio.toFixed(1)}×</b>
            </span>
            {next && (
              <button
                type="button"
                aria-label="Next eclipse in this approach"
                className="meeting-panel__eclipse"
                title={
                  (dark ? dark + ' in Jupiter’s shadow. ' : '') +
                  'Jump to ' +
                  moonName(next.id) +
                  ' in eclipse'
                }
                onClick={() =>
                  model.seek(
                    (midpoint(next) - comparison.opposition) / (comparison.alignment - comparison.opposition),
                  )
                }
              >
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle cx="12" cy="12" r="8" stroke={dark ? '#ffda98' : '#bccbe4'} strokeWidth="1.5" />
                  <path d="M12 4a8 8 0 0 0 0 16q-8-8 0-16" fill="#ffda98" opacity={dark ? 0 : 1} />
                  {dark && <circle cx="12" cy="12" r="10.5" stroke="#ffda98" opacity=".5" />}
                </svg>
              </button>
            )}
            <span title="Direct tidal gradient relative to opposition" style={{ color: colors.gradient }}>
              Tidal gradient <b>{values.gradient.toFixed(1)}×</b>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
