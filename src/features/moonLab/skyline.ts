// An illustrative, azimuth-fixed skyline. Keep the ridges at or below
// zero altitude so they never cover a body above the geometric horizon.
export const harmonics = [[5,.011],[13,.007],[37,.003],[81,.0015],[195,.0008]];

// The display disk spans several degrees. Keep its upper edge on the
// skyline at rise, easing back to the true center as it clears the ridge.
export function displayAltitude(altitude: number, azimuth: number, riseAltitude = -.26) {
  const radians = Math.PI / 180;
  const ridge = harmonics.reduce((h,[n,a]) => h + a * Math.sin(n * azimuth * radians),0);
  const skyline = Math.asin(.5 * ridge - .012) / radians;
  const radius = Math.asin(6 / (150 * .93)) / radians;
  const t = Math.max(0, Math.min(1,(altitude - riseAltitude) / 10));
  return altitude + (skyline - radius - riseAltitude) * (1 - t*t*(3-2*t));
}

