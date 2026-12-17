import type { ObserverLocation } from './types';

// SphereGeometry uses the equirectangular map with Greenwich at u=.5.
// Sample at pointer-down so the site stays put even at fast clock rates.
export function earthSite(uv: { x: number; y: number }): ObserverLocation {
  const latitude = Math.max(-90, Math.min(90, (uv.y - 0.5) * 180));
  const longitude = ((((uv.x * 360) % 360) + 360) % 360) - 180;
  return { latitude, longitude, elevation: 0 };
}

export function surfacePoint(site: ObserverLocation, radius: number): [number, number, number] {
  const lat = (site.latitude * Math.PI) / 180,
    lon = (site.longitude * Math.PI) / 180;
  return [
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  ];
}

export function formatObserver(site: ObserverLocation) {
  const { latitude, longitude } = site;
  return (
    Math.abs(latitude).toFixed(1) +
    (latitude < 0 ? 'S' : 'N') +
    ', ' +
    Math.abs(longitude).toFixed(1) +
    (longitude < 0 ? 'W' : 'E')
  );
}
