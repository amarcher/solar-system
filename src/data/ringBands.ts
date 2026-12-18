// PDS Ring-Moon Systems Node. Planetocentric radii in km, circularized.
// The radial window includes a transparent margin to keep the last ring
// away from the texture seam. The outermost diffuse dust is omitted.
export const ringFrames = {
  saturn: {
    source: 'https://pds-rings.seti.org/saturn/saturn_rings_table.html',
    radius: 60268,
    inner: 66900,
    outer: 144643.2,
  },
  uranus: {
    source: 'https://pds-rings.seti.org/uranus/uranus_tables.html',
    radius: 25559,
    inner: 41000,
    outer: 51800,
  },
};

export const saturnBands = {
  'D ring': [66900, 74491],
  'C ring': [74491, 91975],
  'B ring': [91975, 117500],
  'Cassini Division': [117500, 122050],
  'A ring': [122050, 136770],
  'Encke Gap': [133423, 133745],
  'Keeler Gap': [136487, 136522],
  'F ring': [139826, 140612],
} as const;

// Middle radius, illustrative half-width and peak opacity. Thin bands
// are widened for visibility, without shifting their centers.
export const uranusBands = {
  Six: [41837, 65, 0.06],
  Five: [42234, 60, 0.05],
  Four: [42571, 60, 0.05],
  Alpha: [44718, 98, 0.07],
  Beta: [45661, 98, 0.08],
  Eta: [47176, 65, 0.04],
  Gamma: [47627, 65, 0.04],
  Delta: [48300, 65, 0.04],
  Lambda: [50024, 65, 0.03],
  Epsilon: [51149, 235, 0.18],
} as const;

export function ringFrame(id: string) {
  if (id === 'saturn' || id === 'uranus') return ringFrames[id];
}

export function bandRequest(id: 'saturn' | 'uranus', text: string) {
  const name =
    /^(?:(?:can|could|would) (?:you|we) )?(?:please )?(?:where is|where's|show(?: me| us)?|highlight|find|point out|trace|locate) (?:the )?(.+)$/.exec(
      text,
    )?.[1];
  if (!name) return;
  return features[id].find((b) => b.names.includes(name));
}

// Narrow gaps take precedence over the A ring containing them. The
// transparent margins around each ring system have no pick target.
const saturn = Object.entries(saturnBands)
  .map(([label, [low, high]]) => ({
    label,
    low,
    high,
    center: label === 'F ring' ? 140224 : (low + high) / 2,
    half: (high - low) / 2,
    names: label === 'Cassini Division' ? ['cassini division', 'cassini gap'] : [label.toLowerCase()],
    description:
      label +
      ' runs from about ' +
      low.toLocaleString('en-US') +
      ' to ' +
      high.toLocaleString('en-US') +
      ' km from Saturn’s center.' +
      (label === 'Cassini Division' ? ' It separates the A and B rings.' : ''),
  }))
  .sort((a, b) => a.half - b.half);
const uranus = Object.entries(uranusBands).map(([name, [center, half]]) => ({
  label: name + ' ring',
  low: center - half,
  high: center + half,
  center,
  half,
  names: [name.toLowerCase() + ' ring', 'ring ' + name.toLowerCase()],
  description:
    'The ' +
    name +
    ' ring is centered about ' +
    center.toLocaleString('en-US') +
    ' km from Uranus’s center. The narrow rings are widened here.',
}));
const features = { saturn, uranus };
export type RingFeature = (typeof features)[keyof typeof features][number];
export function bandAtRadius(id: keyof typeof features, radius: number) {
  const km = radius * ringFrames[id].radius;
  return features[id].find((b) => b.low <= km && km < b.high);
}
