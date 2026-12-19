import { saturnBands } from '../../data/ringBands';

const [edge] = saturnBands['Encke Gap'];
function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

// The observer looks down -Z. Keep the planet within the stereo far plane.
// Once close, magnify the sheet separately about the observer, preserving
// its apparent angles while the individual rocks take over in metres.
export function approachFrame(t: number) {
  const flight = smooth(t);
  const inward = flight ** 1.45;
  const range = 302000 * Math.pow(0.000002, inward) * (1 - inward);
  const distance = edge + range;
  const height = range * (0.26 + 0.17 * smooth(flight / 0.4));
  const globeScale = 280 / distance;
  const sheetY = Math.hypot(height * globeScale, 10);
  return {
    globeY: -height * globeScale,
    globeScale: edge / distance,
    sheetY,
    km: height / sheetY,
    range,
    local: smooth((t - 0.7) / 0.3),
  };
}
