import { useCallback, useEffect, useRef, useState } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { DEFAULT_OBSERVER } from '../../astronomy/types';
import './ObserverPicker.css';

export function ObserverPicker() {
  const { observer, setObserver } = useAstronomy();
  const [expanded, setExpanded] = useState(false);

  const request = useRef(0);
  const [message, setMessage] = useState('');
  useEffect(() => () => { request.current++; }, []);
  const edit = (value: number, latitude: boolean) => {
    request.current++;
    setMessage('');
    const limit = latitude ? 90 : 180;
    setObserver({ ...observer, [latitude ? 'latitude' : 'longitude']: Math.max(-limit, Math.min(limit, value)) });
  };

  const handleGeolocate = useCallback(() => {
    if (!navigator.geolocation) return setMessage('Location unavailable. Enter coordinates instead.');
    const id = ++request.current;
    setMessage('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (id !== request.current) return;
        setMessage('');
        setObserver({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          elevation: pos.coords.altitude ?? 0,
        });
      },
      () => { if (id === request.current) setMessage('Location unavailable. Enter coordinates instead.'); },
      { timeout: 10000 },
    );
  }, [setObserver]);

  const formatCoord = (lat: number, lng: number) => {
    const latDir = lat >= 0 ? 'N' : 'S';
    const lngDir = lng >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(1)}${latDir}, ${Math.abs(lng).toFixed(1)}${lngDir}`;
  };

  return (
    <div className="observer-picker">
      <button
        className="observer-picker__toggle"
        onClick={() => setExpanded(!expanded)}
        type="button"
        title="Observer location" aria-expanded={expanded}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        <span className="observer-picker__coords">{observer === DEFAULT_OBSERVER ? 'Greenwich · Change' : formatCoord(observer.latitude, observer.longitude)}</span>
      </button>

      {expanded && (
        <div className="observer-picker__panel">
          <label className="observer-picker__field">
            <span>Lat</span>
            <input
              type="number"
              min={-90}
              max={90}
              step={0.1}
              value={observer.latitude}
              onChange={(e) => edit(Number(e.target.value), true)}
            />
          </label>
          <label className="observer-picker__field">
            <span>Lng</span>
            <input
              type="number"
              min={-180}
              max={180}
              step={0.1}
              value={observer.longitude}
              onChange={(e) => edit(Number(e.target.value), false)}
            />
          </label>
          <button
            className="observer-picker__geo-btn"
            onClick={handleGeolocate}
            type="button"
          >
            Use my location
          </button>
          {message && <small role="status">{message}</small>}
        </div>
      )}
    </div>
  );
}
