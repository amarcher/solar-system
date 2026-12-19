import { formatObserver } from '../../astronomy/earthSite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { DEFAULT_OBSERVER } from '../../astronomy/types';
import './ObserverPicker.css';

export function ObserverPicker({
  expanded,
  toggle,
  tracking,
  children,
}: {
  expanded?: boolean;
  toggle?: () => void;
  tracking?: boolean;
  children?: React.ReactNode;
}) {
  const { observer, setObserver, visitingSite, setSite } = useAstronomy();
  const [localOpen, setLocalOpen] = useState(false);
  const open = expanded ?? localOpen;
  const place = observer === DEFAULT_OBSERVER ? 'Greenwich' : formatObserver(observer);

  const request = useRef(0);
  const [message, setMessage] = useState('');
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const edit = (value: number, latitude: boolean) => {
    request.current++;
    setMessage('');
    const limit = latitude ? 90 : 180;
    setObserver({
      ...observer,
      [latitude ? 'latitude' : 'longitude']: Math.max(-limit, Math.min(limit, value)),
    });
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
      () => {
        if (id === request.current) setMessage('Location unavailable. Enter coordinates instead.');
      },
      { timeout: 10000 },
    );
  }, [setObserver]);

  return (
    <>
      <button
        className={
          'observer-picker__toggle' +
          (toggle ? ' app__toolbar-btn' : '') +
          (tracking ? ' app__toolbar-btn--active' : '')
        }
        aria-label={'Observer location · ' + place + (tracking ? ' · Compass active' : '')}
        onClick={toggle ?? (() => setLocalOpen(!localOpen))}
        type="button"
        title={'Observer location · ' + place}
        aria-expanded={open}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        {!toggle && <span>{place}</span>}
      </button>

      {open && (
        <div className="observer-picker" role="group" aria-label="Observing site">
          <strong aria-live="polite">{place}</strong>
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
          <button className="observer-picker__geo-btn" onClick={handleGeolocate} type="button">
            Use my location
          </button>
          {children}
          {toggle && visitingSite && (
            <button
              className="observer-picker__geo-btn"
              type="button"
              onClick={() => (history.state?.skySite ? history.back() : setSite(null))}
            >
              {history.state?.skySite ? 'Back to globe' : 'Return to my site'}
            </button>
          )}
          {message && <small role="status">{message}</small>}
        </div>
      )}
    </>
  );
}
