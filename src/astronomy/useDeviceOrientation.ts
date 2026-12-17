import { useCallback, useEffect, useRef, useState } from 'react';

type DeviceOrientationPermissionState = 'granted' | 'denied';

interface DeviceOrientationPermissionApi {
  requestPermission?: () => Promise<DeviceOrientationPermissionState>;
}

interface DeviceOrientationEventWithCompass extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

function getDeviceOrientationConstructor(): (typeof DeviceOrientationEvent & DeviceOrientationPermissionApi) | null {
  if (typeof DeviceOrientationEvent === 'undefined') return null;
  return DeviceOrientationEvent as typeof DeviceOrientationEvent & DeviceOrientationPermissionApi;
}

export interface DeviceOrientationState {
  /** Compass heading in degrees (0=N, 90=E, 180=S, 270=W). null if unavailable. */
  heading: number | null;
  /** Rear camera altitude in degrees above the horizon. null if unavailable. */
  pitch: number | null;
  /** Whether device orientation is actively being tracked */
  active: boolean;
  /** Whether the device supports orientation events */
  supported: boolean;
  /** Whether iOS permission has been denied */
  denied: boolean;
  unavailable: boolean;
  /** Start tracking (requests iOS permission if needed — must be called from user gesture) */
  start: () => void;
  /** Stop tracking */
  stop: () => void;
  /** Ref for per-frame heading reads (avoids re-renders) */
  headingRef: React.RefObject<number | null>;
  /** Ref for per-frame pitch reads (avoids re-renders) */
  pitchRef: React.RefObject<number | null>;
}

function needsPermissionRequest(): boolean {
  return typeof getDeviceOrientationConstructor()?.requestPermission === 'function';
}

function isSupported(): boolean {
  return typeof DeviceOrientationEvent !== 'undefined';
}

export function useDeviceOrientation(): DeviceOrientationState {
  const [active, setActive] = useState(false);
  const [denied, setDenied] = useState(false);
  const [supported] = useState(isSupported);

  const headingRef = useRef<number | null>(null);
  const pitchRef = useRef<number | null>(null);

  // Low-frequency state for UI (updated ~4Hz)
  const [heading, setHeading] = useState<number | null>(null);
  const [pitch, setPitch] = useState<number | null>(null);

  const [unavailable, setUnavailable] = useState(false);
  const handleOrientation = useCallback((event: DeviceOrientationEvent) => {
    const look = deviceLook(event);
    if (!look) return;
    headingRef.current = look.heading;
    pitchRef.current = look.altitude;
  }, []);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setHeading(headingRef.current);
      setPitch(pitchRef.current);
    }, 250);
    return () => clearInterval(id);
  }, [active]);

  const listen = useCallback(() => {
    window.addEventListener('deviceorientation', handleOrientation, true);
    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    setActive(true);
    setDenied(false);
    setUnavailable(false);
  }, [handleOrientation]);

  const start = useCallback(() => {
    if (!supported) return;

    if (needsPermissionRequest()) {
      const orientationConstructor = getDeviceOrientationConstructor();
      orientationConstructor?.requestPermission?.()
        .then((state) => {
          if (state === 'granted') {
            listen();
          } else {
            setDenied(true);
          }
        })
        .catch(() => setDenied(true));
    } else {
      listen();
    }
  }, [supported, listen]);

  const detach = useCallback(() => {
    window.removeEventListener('deviceorientation', handleOrientation, true);
    window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
  }, [handleOrientation]);

  const stop = useCallback(() => {
    detach();
    setActive(false);
    headingRef.current = null;
    pitchRef.current = null;
    setHeading(null);
    setPitch(null);
  }, [detach]);

  useEffect(() => detach, [detach]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      if (headingRef.current !== null) return;
      stop();
      setUnavailable(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [active, stop]);

  return { heading, pitch, active, supported, denied, unavailable, start, stop, headingRef, pitchRef };
}

// Project the rear camera axis using the W3C orientation rotation matrix.
// https://www.w3.org/TR/orientation-event/#worked-example
export function deviceLook(e: Pick<DeviceOrientationEventWithCompass, 'alpha' | 'beta' | 'gamma' | 'absolute' | 'webkitCompassHeading'>) {
  if (e.beta === null) return null;
  const rad = Math.PI / 180;
  const beta = e.beta * rad;
  const gamma = (e.gamma ?? 0) * rad;
  const altitude = Math.asin(-Math.cos(beta) * Math.cos(gamma)) / rad;
  const compass = e.webkitCompassHeading;
  if (compass !== undefined && Number.isFinite(compass) && compass >= 0) {
    return { heading: compass % 360, altitude };
  }
  // A relative alpha alone cannot tell us which way is north.
  if (!e.absolute || e.alpha === null) return null;
  const correction = Math.atan2(-Math.sin(gamma), Math.sin(beta) * Math.cos(gamma)) / rad;
  return { heading: (correction - e.alpha + 720) % 360, altitude };
}
