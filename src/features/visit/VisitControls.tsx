import { getMoonsByPlanet } from '../../data/moons';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { Planet } from '../../types/celestialBody';
import { lighting, type Visit } from './model';
import './visit.css';

interface Props {
  planet: Planet;
  planets: Planet[];
  visit: Visit;
  change: (next: Visit | null) => void;
  select: (id: string) => void;
  onLab?: () => void;
}

export function VisitControls({ planet, planets, visit, change, select, onLab }: Props) {
  const reduced = useReducedMotion();
  const moons = getMoonsByPlanet(planet.id);
  const moon = moons.find((m) => m.id === visit.moonId) ?? moons[0];
  const { view, sunlight, atEarthDistance, paused } = visit;
  const { au, flux } = lighting(planet.distanceFromSun, visit);
  const clouds = planet.category === 'gas-giant' || planet.category === 'ice-giant';
  return (
    <section className="visit" aria-label="Explore planet">
      <div className="visit__world">
        <button aria-label="Back to planet" onClick={() => change(null)}>
          ‹
        </button>
        <select aria-label="Visit planet" value={planet.id} onChange={(e) => select(e.target.value)}>
          {planets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {moon && (
          <select
            className="visit__landing"
            aria-label="Land on a moon"
            value={view === 'surface' ? moon.id : ''}
            onChange={(e) => change({ ...visit, view: 'surface', moonId: e.target.value })}
          >
            <option value="" disabled>
              Land on…
            </option>
            {moons.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
        {onLab && <button onClick={onLab}>Moon phases ↗</button>}
      </div>
      <div className="visit__tools">
        <div className="visit__bar">
          <button aria-pressed={view === 'orbit'} onClick={() => change({ ...visit, view: 'orbit' })}>
            Orbit
          </button>
          {moon && (
            <button
              aria-pressed={view === 'follow'}
              onClick={() => change({ ...visit, view: 'follow', moonId: moon.id })}
            >
              Follow {moon.name}
            </button>
          )}
          <button aria-pressed={view === 'sky'} onClick={() => change({ ...visit, view: 'sky' })}>
            {clouds ? 'Cloud tops' : 'Horizon'}
          </button>
          <button
            className="visit__sun"
            aria-label="Sunlight"
            aria-pressed={sunlight}
            onClick={() => change({ ...visit, sunlight: !sunlight, atEarthDistance: false })}
          >
            ☀<span>Sunlight</span>
          </button>
          {!reduced && (
            <button
              aria-label={paused ? 'Resume motion' : 'Pause motion'}
              onClick={() => change({ ...visit, paused: !paused })}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <path d={paused ? 'M2 0L14 7L2 14Z' : 'M2 1H5V13H2ZM9 1H12V13H9Z'} />
              </svg>
            </button>
          )}
        </div>
        {sunlight && (
          <div className="visit__compare">
            <span aria-live="polite">
              {+au.toFixed(2)} AU · {+(100 * flux).toPrecision(3)}% of Earth’s sunlight
            </span>
            {planet.distanceFromSun !== 1 && (
              <button onClick={() => change({ ...visit, atEarthDistance: !atEarthDistance })}>
                {atEarthDistance ? 'Restore distance' : 'Try at 1 AU'}
              </button>
            )}
          </div>
        )}
        <small>Illustration · sizes and distances exaggerated</small>
      </div>
    </section>
  );
}
