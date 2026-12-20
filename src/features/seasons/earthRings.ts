import { ringFrames, saturnBands } from '../../data/ringBands';

export const ringCredit =
  'Imaginary Earth · Artist’s illustration. Saturn’s ring pattern is scaled to Earth’s radius. Brightness and opacity are illustrative.';
export const ringSource = 'https://science.nasa.gov/saturn/facts/';

// Explicit requests only. “Does Earth have rings?” must leave the view alone.
export function ringedEarthRequest(q: string) {
  return /^(?:(?:show(?: me| us)?|see|imagine|open) (?:a )?(?:ringed earth|earth with (?:(?:imaginary|saturn['’]s) )?rings)|give earth (?:an imaginary ring system|(?:saturn['’]s |imaginary )?rings)|(?:put|add) (?:saturn['’]s |imaginary )?rings (?:on|around|to) earth|what (?:if earth had|would earth look like with) (?:saturn['’]s )?rings)$/.test(
    q,
  );
}

export function earthRingCommand(q: string) {
  if (ringedEarthRequest(q)) return 'earth';
  if (/^(?:show|add|turn on|bring back) (?:the |some )?(?:imaginary )?rings$/.test(q)) return 'on';
  if (
    /^(?:(?:remove|hide|turn off|take away) (?:the |earth['’]s )?(?:imaginary )?rings|show(?: me)? earth without rings)$/.test(
      q,
    )
  )
    return 'off';
  if (
    /^(?:where (?:is|does) (?:the |that )?(?:ring |rings['’]? )?shadow(?: fall)?|which hemisphere is in shadow|what (?:is|are) (?:that|those|the) (?:dark )?(?:stripe|stripes|shadow|shadows))$/.test(
      q,
    )
  )
    return 'shadow';
  if (
    /^(?:are (?:the|those|these) rings real|does earth (?:really )?have rings|what (?:is|causes) (?:that|the) gap)$/.test(
      q,
    )
  )
    return 'explain';
}

// In the local noon meridian, a ray from the middle of the sunward B
// ring crosses the unit sphere at the nearer root. Same parallel rays
// as the shader. This describes one point on a band, not its full extent.
export function noonShadow(latitude: number) {
  const [a, b] = saturnBands['B ring'];
  const r = (a + b) / (2 * ringFrames.saturn.radius);
  const angle = (latitude * Math.PI) / 180;
  const s = Math.sin(angle);
  const discriminant = 1 - (r * s) ** 2;
  if (discriminant < 0) return;
  const distance = r * Math.cos(angle) - Math.sqrt(discriminant);
  return (Math.asin(-distance * s) * 180) / Math.PI;
}

export function shadowReading(latitude: number) {
  const at = noonShadow(latitude);
  if (at === undefined) return 'The middle of this imagined B ring casts no shadow on Earth.';
  if (Math.abs(at) < 0.1)
    return 'Sunlight is nearly parallel to the imagined rings. Their shadow narrows to a line near the equator.';
  return (
    'In this illustration the middle of the B ring casts its shadow near ' +
    Math.abs(at).toFixed(1) +
    '° ' +
    (at > 0 ? 'north' : 'south') +
    ' at local noon, on the opposite side of the equator from the overhead Sun.'
  );
}
