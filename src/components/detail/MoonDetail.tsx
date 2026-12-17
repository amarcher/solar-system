import { useLayoutEffect, useRef } from 'react';
import type { Moon } from '../../types/celestialBody';
import { MoonTextureInfo } from './MoonTextureInfo';
import './MoonDetail.css';

interface MoonDetailProps {
  moon: Moon;
  onClose: () => void;
}

export function MoonDetail({ moon, onClose }: MoonDetailProps) {
  const containerRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = containerRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={containerRef}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="moon-detail"
      aria-modal="true"
      aria-label={`Details for ${moon.name}`}
    >
        <button type="button" className="detail__close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>

      <div className="moon-detail__layout">
        <div className="moon-detail__panel moon-detail__panel--left">
          <div className="moon-detail__identity">
            <h2 className="moon-detail__name">{moon.name}</h2>
            <span className="moon-detail__notable">{moon.notableFeature}</span>
          </div>

          <p className="moon-detail__summary">{moon.summary}</p>

          <div className="moon-detail__properties">
            <div className="moon-detail__prop">
              <span className="moon-detail__prop-label">Diameter</span>
              <span className="moon-detail__prop-value">{moon.diameter.toLocaleString()} km</span>
            </div>
            <div className="moon-detail__prop">
              <span className="moon-detail__prop-label">Gravity</span>
              <span className="moon-detail__prop-value">{moon.gravity} m/s²</span>
            </div>
            <div className="moon-detail__prop">
              <span className="moon-detail__prop-label">Temperature</span>
              <span className="moon-detail__prop-value">{moon.meanTemperature}°C</span>
            </div>
            <div className="moon-detail__prop">
              <span className="moon-detail__prop-label">Orbital Period</span>
              <span className="moon-detail__prop-value">{moon.orbitalPeriod.toFixed(1)} days</span>
            </div>
            <div className="moon-detail__prop">
              <span className="moon-detail__prop-label">Day Length</span>
              <span className="moon-detail__prop-value">
                {moon.chaoticRotation
                  ? `Chaotic${moon.tumblePeriod ? ` (spins about every ${moon.tumblePeriod < 48 ? `${Math.round(moon.tumblePeriod)} hours` : `${(moon.tumblePeriod / 24).toFixed(1)} days`})` : ' (unpredictable)'}`
                  : moon.rotationUnknown
                    ? 'Not known yet'
                    : `${(moon.rotationPeriod ?? moon.orbitalPeriod * 24).toFixed(1)} hours`}
              </span>
            </div>
            <div className="moon-detail__prop">
              <span className="moon-detail__prop-label">Distance from Planet</span>
              <span className="moon-detail__prop-value">{moon.distanceFromPlanet.toLocaleString()} km</span>
            </div>
            {moon.orbitInclination !== undefined && (
              <div className="moon-detail__prop">
                <span className="moon-detail__prop-label">Orbit Tilt</span>
                <span className="moon-detail__prop-value">{moon.orbitInclination}°{moon.retrograde ? ' (backwards)' : ''}</span>
              </div>
            )}
          </div>
        </div>

        <div className="moon-detail__panel moon-detail__panel--right">
          <div className="moon-detail__facts">
            <span className="moon-detail__section-label">Fun Facts</span>
            {moon.funFacts.map((fact, i) => (
              <div key={i} className="moon-detail__fact">
                <span className="moon-detail__fact-icon">
                  {['\u2726', '\u26A1', '\uD83D\uDD2D'][i % 3]}
                </span>
                <span className="moon-detail__fact-text">{fact}</span>
              </div>
            ))}
          </div>

          {moon.discoveredBy && (
            <div className="moon-detail__meta">
              Discovered by {moon.discoveredBy} ({moon.yearDiscovered})
            </div>
          )}

          <MoonTextureInfo moon={moon} />
        </div>
      </div>
    </dialog>
  );
}
